import {
  compareDatesIso,
  err,
  ok,
  verifierTransition,
  elireScenario,
  type Objet,
  type Scenario,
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
  type IssuePorte,
  type Initiative,
} from '@cadre/domaine'
import { evenementDecision, motifValide, MOTIF_MAX, tachesDeDecision, type NouvelleTache } from './trace-decision.ts'
import { charger, creer, ecrireObjet, enEcriture, enregistrer, estDecidable, inscriptionProchaineSeance, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { typeDecisionPermis } from '../extensions.ts'
import { effetValidation } from './validation.ts'
import { effetPriorisation } from './priorisation-effet.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

const sansLienVers = (liens: readonly Lien[], type: Lien['type'], cible: string): Lien[] => liens.filter((l) => !(l.type === type && l.cible === cible))

export type EntreeRedigerBrouillonDecision = {
  /** Type de la décision (`adr` par défaut : le MVP ne connaissait que lui). `adr` exige l'extension Architecture. */
  typeDecision?: TypeDecision | undefined
  titre: string
  decideur: string
  corps?: string | undefined
  /** Instance qui prend la décision (absent : celle du type de décision) et portefeuille concerné. */
  typeInstance?: TypeInstance | null | undefined
  portefeuille?: CodeParametre | null | undefined
  /** Initiative qui a déclenché la décision (absent : décision transverse). `bloquant` et `requisAvant` sont portés par le lien. */
  initiative?: { id: IniId; bloquant: boolean; requisAvant?: RequisAvant | undefined } | undefined
  regles?: readonly { regle: RegId; action: 'cree' | 'modifie' | 'deroge' }[] | undefined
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
      const passage = verifierTransition('decision', decision.statut, 'soumise')
      if (!passage.ok) return passage
      if (decision.corps.trim() === '') return err(validation('corps', 'decision_sans_texte'))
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

export type EntreeDesinscrireAdr = { revue: InstanceId; adr: DecisionId }

/**
 * Retire un ADR de l'ordre du jour d'une revue (le lien est porté par l'ADR : l'utilisateur n'a pas à le savoir). Possible tant que
 * la séance n'est ni tenue ni close, et tant qu'aucune issue n'a été posée.
 */
export const desinscrireAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeDesinscrireAdr): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'desinscrireAdr', entree.adr)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'planifiee' && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const adr = await charger(deps.depot, entree.adr, 'decision')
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
  /** Nouvelle date de revue d'une dérogation maintenue (obligatoire pour la maintenir, postérieure à la séance). */
  dateRevue?: DateIso | undefined
  /** Tâches d'instruction complémentaire : **au moins une** quand la décision est reportée ou qu'un complément est demandé. */
  taches?: readonly NouvelleTache[] | undefined
  /** Décision de porte acceptée : issue tranchée par l'instance (go, go avec réserves, ajourné, no-go) ; absente : l'issue proposée dans le lien. */
  issuePorte?: IssuePorte | undefined
  /** Avis d'architecture accepté : teneur de l'avis ; absente : l'avis proposé dans le lien. */
  avis?: AvisArchitecture | undefined
}

/**
 * Pose l'issue d'un ADR, en séance (revue à l'ordre du jour validé) ou hors séance. `accepte` et `refuse` changent le statut
 * et renseignent `validePar` ; `reporte` et `complement_demande` le laissent en l'état et **exigent des tâches** d'instruction.
 * Le motif est obligatoire ; l'issue, l'auteur, la date, la revue (ou « hors séance ») et le motif sont tracés dans l'ADR.
 * Seuls les ADR décidables (proposés, ou acceptés en dérogation) reçoivent une issue. Accepter une dérogation exige une date de
 * revue ; la maintenir en exige une nouvelle. Un ADR accepté qui agit sur une règle (création ou modification) en fait naître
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
    const reportee = issue === 'reporte' || issue === 'complement_demande'
    const nouvelles = entree.taches ?? []
    if (reportee && nouvelles.length === 0) return err(validation('taches', 'taches_requises'))
    if (!reportee && nouvelles.length > 0) return err(validation('taches', 'taches_non_attendues'))
    if (entree.revue === undefined && issue === 'reporte') return err(validation('issue', 'report_hors_seance'))
    return enEcriture(async () => {
      const adr = await charger(deps.depot, entree.id, 'decision')
      if (!adr.ok) return adr
      const revue = entree.revue === undefined ? undefined : await charger(deps.depot, entree.revue, 'instance')
      if (revue !== undefined && !revue.ok) return revue
      if (revue?.ok && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const inscription = entree.revue === undefined ? undefined : adr.valeur.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === entree.revue)
      if (entree.revue !== undefined) {
        if (inscription === undefined) return err({ code: 'objet_introuvable', id: entree.revue })
        if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: inscription.issue })
      }
      if (!estDecidable(adr.valeur)) return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })

      let vers = adr.valeur.statut
      if (issue === 'accepte') vers = 'acceptee'
      else if (issue === 'refuse') vers = 'rejetee'
      const passage = verifierTransition('decision', adr.valeur.statut, vers)
      if (!passage.ok) return passage
      const aujourdhui = deps.horloge.aujourdhui()
      const dateSeance = revue?.ok ? revue.valeur.date : aujourdhui

      // Dérogation : l'ADR qui déroge doit porter la date de revue (lien `accepte`) ; la maintenir demande une nouvelle date.
      let liens = adr.valeur.liens.map((l) => (inscription !== undefined && l === inscription ? { ...inscription, issue } : l))
      const derogue = adr.valeur.liens.some((l) => l.type === 'agit_sur' && l.action === 'deroge')
      const porteDateRevue = adr.valeur.liens.some((l) => l.type === 'accepte')
      if (issue === 'accepte' && (derogue || porteDateRevue)) {
        if (!porteDateRevue) return err(validation('liens', 'derogation_sans_date_revue'))
        if (adr.valeur.statut === 'acceptee' && entree.dateRevue === undefined) return err(validation('dateRevue', 'date_revue_requise'))
        if (entree.dateRevue !== undefined) {
          const nouvelle = entree.dateRevue
          if (compareDatesIso(nouvelle, dateSeance) <= 0) return err(validation('dateRevue', 'date_revue_passee'))
          liens = liens.map((l) => (l.type === 'accepte' ? { ...l, dateRevue: nouvelle } : l))
        }
      }

      // Une dérogation acceptée doit avoir une date de revue dans le futur (comme `accepterNcParDerogation`), même quand elle vient du lien préparé.
      if (issue === 'accepte' && liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, dateSeance) <= 0)) return err(validation('dateRevue', 'date_revue_passee'))

      // Règles à faire évoluer : toutes lues et validées avant la première écriture.
      const regles: Regle[] = []
      if (issue === 'accepte' && adr.valeur.statut === 'soumise') {
        for (const l of adr.valeur.liens) {
          if (l.type !== 'agit_sur' || l.action === 'deroge') continue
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
      }
      // L4-E08 : accepter une décision de planification élit son scénario (RG-SCN-01) ; l'ancien élu du portefeuille passe en archive.
      // Un scénario devenu archivé ou déjà élu n'empêche pas la décision (rien ne bloque) : l'alerte `election_sans_effet` le dit.
      const scenarios: Objet[] = []
      if (issue === 'accepte' && adr.valeur.statut === 'soumise' && adr.valeur.typeDecision === 'planification') {
        const cible = adr.valeur.liens.find((l) => l.type === 'elit')
        const lu = cible === undefined ? undefined : await charger(deps.depot, cible.cible, 'scenario')
        if (lu?.ok === true) {
          const tous = (await deps.depot.lister('scenario')).filter((o): o is Scenario => o.type === 'scenario')
          const effet = elireScenario(lu.valeur, tous, adr.valeur.id)
          if (effet.ok) {
            for (const s of [...effet.valeur.archives, effet.valeur.elu]) {
              const p = await preparer(deps, s, decideur)
              if (!p.ok) return p
              scenarios.push(p.valeur)
            }
          }
        }
      }
      // L4-E10 : accepter une décision de porte fait avancer le cycle de validation de l'initiative ; accepter un avis d'architecture
      // remplit le prérequis de la porte B. Lu et validé avant la première écriture ; une cible disparue n'empêche pas la décision
      // (alerte `porte_sans_effet` à la lecture).
      let initiative: Initiative | null = null
      if (issue === 'accepte' && adr.valeur.statut === 'soumise') {
        const effet = await effetValidation(deps, adr.valeur, { issuePorte: entree.issuePorte, avis: entree.avis })
        if (!effet.ok) return effet
        if (effet.valeur !== null) {
          const p = await preparer(deps, effet.valeur.initiative, decideur)
          if (!p.ok) return p
          initiative = p.valeur as Initiative
          liens = liens.map((l) => (l.type === effet.valeur?.lien.type && l.cible === effet.valeur.lien.cible ? effet.valeur.lien : l))
        }
      }
      // L4-E05 : accepter une décision de priorisation fixe la priorité et le rang des initiatives citées (RG-PRI-01), lus et validés avant l'écriture.
      let priorites: readonly Objet[] = []
      if (issue === 'accepte' && adr.valeur.statut === 'soumise') {
        const effet = await effetPriorisation(deps, adr.valeur, decideur)
        if (!effet.ok) return effet
        priorites = effet.valeur
      }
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
      const preparees = []
      for (const regle of regles) {
        const p = await preparer(deps, regle, decideur)
        if (!p.ok) return p
        preparees.push(p.valeur)
      }
      // Les écritures ne peuvent plus échouer que par panne technique (exception).
      const ecrit = await ecrireObjet(deps, decide.valeur, decideur)
      if (!ecrit.ok) return ecrit
      for (const regle of preparees) {
        const ecrite = await ecrireObjet(deps, regle, decideur)
        if (!ecrite.ok) return ecrite
      }
      if (initiative !== null) {
        const ecrite = await ecrireObjet(deps, initiative, decideur)
        if (!ecrite.ok) return ecrite
      }
      for (const o of priorites) {
        const ecrite = await ecrireObjet(deps, o, decideur)
        if (!ecrite.ok) return ecrite
      }
      // Anciens élus en archive d'abord, puis le nouvel élu : jamais deux élus à la fois, même si l'écriture s'interrompt.
      for (const s of scenarios) {
        const ecrit2 = await ecrireObjet(deps, s, decideur)
        if (!ecrit2.ok) return ecrit2
      }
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
