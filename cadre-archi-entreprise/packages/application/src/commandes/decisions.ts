import {
  compareDatesIso,
  optionsInsuffisantes,
  err,
  ok,
  verifierTransition,
  type Decision,
  type TypeDecision,
  type TypeInstance,
  type CodeParametre,
  type DecisionId,
  type DateIso,
  type IniId,
  type IssueDecision,
  type Lien,
  type RegId,
  type RequisAvant,
  type InstanceId,
  type Regle,
  type Result,
  type AvisArchitecture,
  type Initiative,
  type Objet,
  type PersonneDesignee,
} from '@cadre/domaine'
import { evenementDecision, motifValide, MOTIF_MAX, tachesDeDecision, type NouvelleTache } from './trace-decision.ts'
import { charger, creer, ecrireObjet, enEcriture, enregistrer, estDecidable, inscriptionProchaineSeance, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { peutAgirSurRevues } from './revues-commun.ts'
import { typeDecisionPermis } from '../extensions.ts'
import { effetValidation } from './validation.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

const sansLienVers = (liens: readonly Lien[], type: Lien['type'], cible: string): Lien[] => liens.filter((l) => !(l.type === type && l.cible === cible))

export type EntreeRedigerBrouillonDecision = {
  /** Type de la décision (`adr` par défaut : le MVP ne connaissait que lui). `adr` exige l'extension Architecture. */
  typeDecision?: TypeDecision | undefined
  titre: string
  decideur: PersonneDesignee
  corps?: string | undefined
  /** Instance qui prend la décision (absent : celle du type de décision) et portefeuille concerné. */
  typeInstance?: TypeInstance | null | undefined
  portefeuille?: CodeParametre | null | undefined
  /** Initiative qui a déclenché la décision (absent : décision transverse). `bloquant` et `requisAvant` sont portés par le lien. */
  initiative?: { id: IniId; bloquant: boolean; requisAvant?: RequisAvant | undefined } | undefined
  regles?: readonly { regle: RegId; action: 'cree' | 'modifie' }[] | undefined
}

/** Crée une décision en brouillon, rédigée à la main (le brouillon généré par l'assistant est dans `assistant.ts`). */
export const redigerBrouillonDecision =
  (deps: DepsEcriture) =>
  async (entree: EntreeRedigerBrouillonDecision): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerBrouillonDecision')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const typeDecision = entree.typeDecision ?? 'adr'
    const permis = typeDecisionPermis(deps, typeDecision)
    if (!permis.ok) return permis
    // Le type `arbitrage_budgetaire` n'est créé que par `acterSnapshot` (V4-11).
    if (typeDecision === 'arbitrage_budgetaire') return err(validation('typeDecision', 'type_reserve'))
    // UX-E36 Q4 : plus de porte sans revue ; la porte se propose depuis sa revue (`proposerDecisionRevue`), une porte existante se rattache (`rattacherDecisionRevue`).
    if (typeDecision === 'porte') return err(validation('typeDecision', 'porte_sans_revue'))
    const liens: Lien[] = []
    if (entree.initiative !== undefined) {
      // Un ADR bloquant non tranché ne peut viser une initiative déjà décidée (même règle que `gererLien`).
      if (entree.initiative.bloquant) {
        const ini = await deps.depot.lire(entree.initiative.id)
        if (ini.ok && ['decidee', 'en_realisation', 'cloturee'].includes(ini.valeur.statut)) {
          return err({ code: 'adr_bloquant_non_tranche', initiative: entree.initiative.id, adrs: [] })
        }
      }
      liens.push({ type: 'decide_pour', cible: entree.initiative.id, bloquant: entree.initiative.bloquant, requisAvant: entree.initiative.requisAvant ?? null })
    }
    for (const r of entree.regles ?? []) liens.push({ type: 'agit_sur', cible: r.regle, action: r.action })
    const ecrit = await creer(
      deps,
      'decision',
      (id) => ({
        id, type: 'decision', typeDecision, statut: 'brouillon', titre: entree.titre, decideur: entree.decideur, corps: entree.corps ?? '',
        typeInstance: entree.typeInstance ?? null, portefeuille: entree.portefeuille ?? null,
        liens, creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
  }

/**
 * Soumet la décision : brouillon → soumise, puis l'inscrit à la **prochaine séance de son instance** (séance planifiée, à venir ;
 * lien `inscrit_a`). Sans séance prévue, la soumission réussit quand même : l'alerte `aucune_seance_prevue` est calculée à la lecture
 * (rien ne bloque). Une décision sans texte n'est pas soumise. La transition est tracée (motif facultatif).
 */
export const soumettreDecision =
  (deps: DepsEcriture) =>
  async (entree: { id: DecisionId; motif?: string | undefined }): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'soumettreDecision', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const motif = (entree.motif ?? '').trim()
    if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'decision')
      if (!lu.ok) return lu
      const decision = lu.valeur
      // Le porteur ne propose que la décision de porte d'une initiative qu'il porte (UX-E35, 15 déc.) ; l'architecte propose toute décision.
      if (!acces.valeur.roles.includes('architecte')) {
        const franchit = decision.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit' && l.revue !== undefined)
        const ini = franchit === undefined ? null : await deps.depot.lire(franchit.cible)
        if (decision.typeDecision !== 'porte' || ini === null || !ini.ok || ini.valeur.type !== 'initiative' || !peutAgirSurRevues(ini.valeur, acces.valeur)) {
          deps.journal.refus({ utilisateur: auteur, usecase: 'soumettreDecision', raison: 'role_insuffisant', objet: entree.id })
          return err({ code: 'non_autorise', usecase: 'soumettreDecision' })
        }
      }
      const passage = verifierTransition('decision', decision.statut, 'soumise')
      if (!passage.ok) return passage
      if (decision.corps.trim() === '') return err(validation('corps', 'decision_sans_texte'))
      if (optionsInsuffisantes(decision)) return err(validation('options', 'options_insuffisantes'))
      const aujourdhui = deps.horloge.aujourdhui()
      const inscription = await inscriptionProchaineSeance(deps, decision)
      const ecrit = await enregistrer(
        deps,
        {
          ...decision,
          statut: 'soumise',
          liens: [...decision.liens, ...inscription],
          trace: [...decision.trace, evenementDecision(decision, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'soumise', motif })],
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

export type EntreeInscrireAdrARevue = { id: DecisionId; revue: InstanceId; ordre?: number | undefined; dureeMin?: number | undefined }

/** Inscrit un ADR proposé à l'ordre du jour d'une revue encore planifiée (le lien `inscrit_a` porte ordre, durée et, plus tard, l'issue). */
export const inscrireAdrARevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeInscrireAdrARevue): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'inscrireAdrARevue', entree.id)
    if (!acces.ok) return acces
    // Instance et ADR sont lus et écrits dans la même exclusivité : pas d'inscription dans une séance validée entre-temps.
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const adr = await charger(deps.depot, entree.id, 'decision')
      if (!adr.ok) return adr
      if (adr.valeur.statut !== 'soumise') return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })
      const lien: LienInscription = { type: 'inscrit_a', cible: entree.revue, ordre: entree.ordre ?? null, dureeMin: entree.dureeMin ?? null, issue: null }
      const ecrit = await enregistrer(deps, { ...adr.valeur, liens: [...sansLienVers(adr.valeur.liens, 'inscrit_a', entree.revue), lien] }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

export type EntreeDesinscrireAdr = { revue: InstanceId; id: DecisionId }

/**
 * Retire un ADR de l'ordre du jour d'une revue (le lien est porté par l'ADR : l'utilisateur n'a pas à le savoir). Possible tant que
 * la séance n'est ni tenue ni close, et tant qu'aucune issue n'a été posée.
 */
export const desinscrireAdr = (deps: DepsEcriture) => retirerDeLaSeance(deps, 'desinscrireAdr')

/** Retire une décision de l'ordre du jour d'une séance (UX-E39) : généralisation de `desinscrireAdr`, même règle (séance ni tenue ni close, point sans issue). */
export const desinscrireDecision = (deps: DepsEcriture) => retirerDeLaSeance(deps, 'desinscrireDecision')

const retirerDeLaSeance =
  (deps: DepsEcriture, usecase: 'desinscrireAdr' | 'desinscrireDecision') =>
  async (entree: EntreeDesinscrireAdr): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, usecase, entree.id)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'planifiee' && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const adr = await charger(deps.depot, entree.id, 'decision')
      if (!adr.ok) return adr
      const inscription = adr.valeur.liens.find((l) => l.type === 'inscrit_a' && l.cible === entree.revue)
      if (inscription === undefined) return err(validation('decision', 'lien_introuvable'))
      if (inscription.type === 'inscrit_a' && (inscription.issue ?? null) !== null) return err(validation('decision', 'lien_decision_prise'))
      const ecrit = await enregistrer(deps, { ...adr.valeur, liens: sansLienVers(adr.valeur.liens, 'inscrit_a', entree.revue) }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

export type EntreeDeciderAdr = {
  id: DecisionId
  /** Instance dont l'ordre du jour est validé ; **absente : décision hors séance** (accepte, refuse ou complément seulement). */
  revue?: InstanceId | undefined
  issue: IssueDecision
  /** Pourquoi : obligatoire pour toute issue, tracé avec l'auteur, la date et la revue. */
  motif: string
  /** Nouvelle date de revue d'un écart maintenu (obligatoire pour la maintenir, postérieure à la séance). */
  dateRevue?: DateIso | undefined
  /** Tâches d'instruction complémentaire : **au moins une** quand la décision est reportée ou qu'un complément est demandé. */
  taches?: readonly NouvelleTache[] | undefined
  /** Avis d'architecture accepté : teneur de l'avis ; absente : l'avis proposé dans le lien. */
  avis?: AvisArchitecture | undefined
}

type Aucune = ErreurCommande | null

const estReportee = (issue: IssueDecision): boolean => issue === 'reporte' || issue === 'complement_demande'

/** Contrôles de l'entrée, avant toute lecture : tâches d'instruction attendues (ou non) selon l'issue, report impossible hors séance. */
const controlerEntreeDecision = (entree: EntreeDeciderAdr): Aucune => {
  const nouvelles = entree.taches ?? []
  const reportee = estReportee(entree.issue)
  if (reportee && nouvelles.length === 0) return validation('taches', 'taches_requises')
  if (!reportee && nouvelles.length > 0) return validation('taches', 'taches_non_attendues')
  if (entree.revue === undefined && entree.issue === 'reporte') return validation('issue', 'report_hors_seance')
  return null
}

/** Statut visé : l'acceptation et le refus changent le statut, les autres issues le laissent en l'état. */
const statutVise = (statut: Decision['statut'], issue: IssueDecision): Decision['statut'] => {
  if (issue === 'accepte') return 'acceptee'
  return issue === 'refuse' ? 'rejetee' : statut
}

type Seance = { readonly dateSeance: DateIso | undefined; readonly inscription: LienInscription | undefined }

/** Revue à l'ordre du jour validé et inscription de l'ADR sans issue (décision en séance) ; l'ADR doit être décidable. */
const lireSeance = async (deps: DepsEcriture, entree: EntreeDeciderAdr, adr: Decision): Promise<Result<Seance, ErreurCommande>> => {
  if (entree.revue === undefined) return estDecidable(adr) ? ok({ dateSeance: undefined, inscription: undefined }) : err({ code: 'etat_incompatible', id: adr.id, statut: adr.statut })
  const revue = await charger(deps.depot, entree.revue, 'instance')
  if (!revue.ok) return revue
  if (revue.valeur.statut !== 'ordre_du_jour_valide' && revue.valeur.statut !== 'tenue') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
  const inscription = adr.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === entree.revue)
  if (inscription === undefined) return err({ code: 'objet_introuvable', id: entree.revue })
  if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: adr.id, statut: inscription.issue })
  if (!estDecidable(adr)) return err({ code: 'etat_incompatible', id: adr.id, statut: adr.statut })
  return ok({ dateSeance: revue.valeur.date, inscription })
}

/**
 * Liens de l'ADR après l'issue. Écart accepté : l'ADR porte la date de revue (lien `accepte`) ; le maintenir demande une nouvelle date.
 * Un écart accepté doit avoir une date de revue dans le futur (comme `accepterNcParAdr`), même quand elle vient du lien préparé.
 */
const liensApresIssue = (adr: Decision, issue: IssueDecision, seance: Seance, dateSeance: DateIso, dateRevue: DateIso | undefined): Result<Lien[], ErreurCommande> => {
  let liens: Lien[] = adr.liens.map((l) => (seance.inscription !== undefined && l === seance.inscription ? { ...seance.inscription, issue } : l))
  if (issue !== 'accepte') return ok(liens)
  if (adr.liens.some((l) => l.type === 'accepte')) {
    if (adr.statut === 'acceptee' && dateRevue === undefined) return err(validation('dateRevue', 'date_revue_requise'))
    if (dateRevue !== undefined) {
      if (compareDatesIso(dateRevue, dateSeance) <= 0) return err(validation('dateRevue', 'date_revue_passee'))
      liens = liens.map((l) => (l.type === 'accepte' ? { ...l, dateRevue } : l))
    }
  }
  if (liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, dateSeance) <= 0)) return err(validation('dateRevue', 'date_revue_passee'))
  return ok(liens)
}

/** Règles à faire évoluer (nouvelle version) par l'acceptation d'un ADR soumis : toutes lues et validées avant la première écriture. */
const reglesEvoluees = async (deps: DepsEcriture, adr: Decision, issue: IssueDecision): Promise<Result<Regle[], ErreurCommande>> => {
  const regles: Regle[] = []
  if (issue !== 'accepte' || adr.statut !== 'soumise') return ok(regles)
  for (const l of adr.liens) {
    if (l.type !== 'agit_sur') continue
    const regle = await charger(deps.depot, l.cible, 'regle')
    if (!regle.ok) return regle
    if (regle.valeur.statut === 'retiree') return err({ code: 'etat_incompatible', id: regle.valeur.id, statut: regle.valeur.statut })
    regles.push({
      ...regle.valeur,
      version: regle.valeur.version + 1,
      origine: 'adr',
      statut: l.action === 'cree' && regle.valeur.statut === 'brouillon' ? 'active' : regle.valeur.statut,
    })
  }
  return ok(regles)
}

/**
 * Accepter un avis d'architecture le rattache à la revue visée (prérequis de la porte B) ; la décision d'une revue se rend par `rendreDecisionRevue`. Lu et validé avant la première écriture ; une cible disparue n'empêche pas la décision
 * (alerte `porte_sans_effet` à la lecture).
 */
const effetSurInitiative = async (deps: DepsEcriture, adr: Decision, issue: IssueDecision, entree: EntreeDeciderAdr, liens: Lien[], decideur: string): Promise<Result<{ initiative: Initiative | null; liens: Lien[] }, ErreurCommande>> => {
  if (issue !== 'accepte' || adr.statut !== 'soumise') return ok({ initiative: null, liens })
  const effet = await effetValidation(deps, adr, { avis: entree.avis })
  if (!effet.ok) return effet
  if (effet.valeur === null) return ok({ initiative: null, liens })
  const { lien, initiative } = effet.valeur
  const p = await preparer(deps, initiative, decideur)
  if (!p.ok) return p
  return ok({ initiative: p.valeur as Initiative, liens: liens.map((l) => (l.type === lien.type && l.cible === lien.cible ? lien : l)) })
}

const preparerEnsemble = async (deps: DepsEcriture, regles: readonly Regle[], decideur: string): Promise<Result<Objet[], ErreurCommande>> => {
  const preparees: Objet[] = []
  for (const regle of regles) {
    const p = await preparer(deps, regle, decideur)
    if (!p.ok) return p
    preparees.push(p.valeur)
  }
  return ok(preparees)
}

/** Les écritures ne peuvent plus échouer que par panne technique (exception) : la décision d'abord, puis ses effets. Rend la première. */
const ecrireEnsemble = async (deps: DepsEcriture, objets: readonly [Objet, ...Objet[]], decideur: string): Promise<Result<Objet, ErreurCommande>> => {
  const [premier, ...suite] = objets
  const ecrit = await ecrireObjet(deps, premier, decideur)
  if (!ecrit.ok) return ecrit
  for (const objet of suite) {
    const ecrite = await ecrireObjet(deps, objet, decideur)
    if (!ecrite.ok) return ecrite
  }
  return ecrit
}

/**
 * Pose l'issue d'un ADR, en séance (revue à l'ordre du jour validé) ou hors séance. `accepte` et `refuse` changent le statut
 * et renseignent `validePar` ; `reporte` et `complement_demande` le laissent en l'état et **exigent des tâches** d'instruction.
 * Le motif est obligatoire ; l'issue, l'auteur, la date, la revue (ou « hors séance ») et le motif sont tracés dans l'ADR.
 * Seuls les ADR décidables (proposés, ou acceptés avec un écart à revoir) reçoivent une issue. Accepter un écart (lien `accepte`) exige une date de
 * revue ; le maintenir en exige une nouvelle. Un ADR accepté qui agit sur une règle (création ou modification) en fait naître
 * une nouvelle version. Tout est validé avant la première écriture ; réservé au décideur.
 */
export const deciderAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeciderAdr): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'deciderAdr', entree.id)
    if (!acces.ok) return acces
    const decideur = acces.valeur.id
    const motif = motifValide(entree.motif)
    if (!motif.ok) return motif
    const issue = entree.issue
    const refus = controlerEntreeDecision(entree)
    if (refus !== null) return err(refus)
    const nouvelles = entree.taches ?? []
    return enEcriture(async () => {
      const adr = await charger(deps.depot, entree.id, 'decision')
      if (!adr.ok) return adr
      // UX-E21 : une décision liée à une revue d'engagement se tranche par `rendreDecisionRevue` ; seul le report (reporte, complément demandé) reste ici.
      if (!estReportee(issue) && adr.valeur.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) return err(validation('id', 'utiliser_rendre_decision'))
      const seance = await lireSeance(deps, entree, adr.valeur)
      if (!seance.ok) return seance

      const vers = statutVise(adr.valeur.statut, issue)
      const passage = verifierTransition('decision', adr.valeur.statut, vers)
      if (!passage.ok) return passage
      const aujourdhui = deps.horloge.aujourdhui()
      const liensIssue = liensApresIssue(adr.valeur, issue, seance.valeur, seance.valeur.dateSeance ?? aujourdhui, entree.dateRevue)
      if (!liensIssue.ok) return liensIssue
      const regles = await reglesEvoluees(deps, adr.valeur, issue)
      if (!regles.ok) return regles
      const effet = await effetSurInitiative(deps, adr.valeur, issue, entree, liensIssue.valeur, decideur)
      if (!effet.ok) return effet
      const { initiative, liens } = effet.valeur

      const contexte = { date: aujourdhui, auteur: decideur }
      const nature = { nature: 'issue' as const, vers, issue, revue: entree.revue ?? null, motif: motif.valeur }
      const decide = await preparer(deps, {
        ...adr.valeur,
        statut: vers,
        liens,
        trace: [...adr.valeur.trace, evenementDecision(adr.valeur, contexte, nature)],
        taches: tachesDeDecision(adr.valeur.taches, nouvelles, { ...contexte, revue: entree.revue ?? null, issue }),
        ...(vers === adr.valeur.statut ? {} : { dateDecision: aujourdhui, validePar: decideur }),
      }, decideur)
      if (!decide.ok) return decide
      const preparees = await preparerEnsemble(deps, regles.valeur, decideur)
      if (!preparees.ok) return preparees
      const ecrit = await ecrireEnsemble(deps, [decide.valeur, ...preparees.valeur, ...(initiative === null ? [] : [initiative])], decideur)
      if (!ecrit.ok) return ecrit
      return ok(ecrit.valeur as Decision)
    })
  }

export type EntreeRemplacerAdr = { id: DecisionId; remplacePar: DecisionId }

/** L'ADR `remplacePar` (déjà accepté) remplace l'ADR accepté `id` : lien `remplace` posé dans le nouveau, l'ancien passe à remplacé. */
export const remplacerAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeRemplacerAdr): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'remplacerAdr', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.id === entree.remplacePar) return err({ code: 'lien_vers_soi_meme', lien: 'remplace', cible: entree.id })
    return enEcriture(async () => {
      const ancien = await charger(deps.depot, entree.id, 'decision')
      if (!ancien.ok) return ancien
      const nouveau = await charger(deps.depot, entree.remplacePar, 'decision')
      if (!nouveau.ok) return nouveau
      if (nouveau.valeur.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: nouveau.valeur.id, statut: nouveau.valeur.statut })
      if (ancien.valeur.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: ancien.valeur.id, statut: ancien.valeur.statut })
      const lie = await enregistrer(
        deps,
        { ...nouveau.valeur, liens: [...sansLienVers(nouveau.valeur.liens, 'remplace', entree.id), { type: 'remplace', cible: entree.id }] },
        auteur,
      )
      if (!lie.ok) return lie
      const remplace = await enregistrer(deps, { ...ancien.valeur, statut: 'remplacee', trace: [...ancien.valeur.trace, evenementDecision(ancien.valeur, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: 'remplacee', motif: `Remplacé par ${entree.remplacePar}` })] }, auteur)
      return remplace.ok ? ok(remplace.valeur as Decision) : remplace
    })
  }
