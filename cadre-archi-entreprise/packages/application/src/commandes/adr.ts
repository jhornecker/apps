import {
  compareDatesIso,
  err,
  ok,
  verifierTransition,
  type Adr,
  type AdrId,
  type DateIso,
  type IniId,
  type IssueDecision,
  type Lien,
  type RegId,
  type RequisAvant,
  type RevId,
  type Regle,
  type Result,
} from '@cadre/domaine'
import { evenementAdr, motifValide, MOTIF_MAX, tachesDeDecision, type NouvelleTache } from './trace-adr.ts'
import { charger, creer, ecrireObjet, enEcriture, enregistrer, estDecidable, modifier, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

const sansLienVers = (liens: readonly Lien[], type: Lien['type'], cible: string): Lien[] => liens.filter((l) => !(l.type === type && l.cible === cible))

export type EntreeRedigerBrouillonAdr = {
  titre: string
  decideur: string
  corps?: string | undefined
  /** Initiative qui a déclenché l'ADR (absent : ADR transverse). `bloquant` et `requisAvant` sont portés par le lien. */
  initiative?: { id: IniId; bloquant: boolean; requisAvant?: RequisAvant | undefined } | undefined
  regles?: readonly { regle: RegId; action: 'cree' | 'modifie' | 'deroge' }[] | undefined
}

/** Crée un ADR en brouillon, rédigé à la main (le brouillon généré par l'assistant arrive avec l'epic IA). */
export const redigerBrouillonAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeRedigerBrouillonAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerBrouillonAdr')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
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
      'adr',
      (id) => ({
        id, type: 'adr', statut: 'brouillon', titre: entree.titre, decideur: entree.decideur, corps: entree.corps ?? '',
        liens, creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Adr) : ecrit
  }

/** Propose l'ADR à la décision : brouillon → proposé. Un ADR sans texte n'est pas proposable. La transition est tracée (motif facultatif). */
export const proposerAdr =
  (deps: DepsEcriture) =>
  async (entree: { id: AdrId; motif?: string | undefined }): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerAdr', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const motif = (entree.motif ?? '').trim()
    if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
    const r = await modifier(deps, 'adr', entree.id, auteur, (adr) => {
      const passage = verifierTransition('adr', adr.statut, 'propose')
      if (!passage.ok) return passage
      if (adr.corps.trim() === '') return err(validation('corps', 'adr_sans_texte'))
      return ok({ ...adr, statut: 'propose', trace: [...adr.trace, evenementAdr(adr, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: 'propose', motif })] })
    })
    return r.ok ? ok(r.valeur as Adr) : r
  }

export type EntreeInscrireAdrARevue = { id: AdrId; revue: RevId; ordre?: number | undefined; dureeMin?: number | undefined }

/** Inscrit un ADR proposé à l'ordre du jour d'une revue encore planifiée (le lien `inscrit_a` porte ordre, durée et, plus tard, l'issue). */
export const inscrireAdrARevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeInscrireAdrARevue): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'inscrireAdrARevue', entree.id)
    if (!acces.ok) return acces
    // Revue et ADR sont lus et écrits dans la même exclusivité : pas d'inscription dans une séance validée entre-temps.
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const adr = await charger(deps.depot, entree.id, 'adr')
      if (!adr.ok) return adr
      if (adr.valeur.statut !== 'propose') return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })
      const lien: LienInscription = { type: 'inscrit_a', cible: entree.revue, ordre: entree.ordre ?? null, dureeMin: entree.dureeMin ?? null, issue: null }
      const ecrit = await enregistrer(deps, { ...adr.valeur, liens: [...sansLienVers(adr.valeur.liens, 'inscrit_a', entree.revue), lien] }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Adr) : ecrit
    })
  }

export type EntreeDesinscrireAdr = { revue: RevId; adr: AdrId }

/**
 * Retire un ADR de l'ordre du jour d'une revue (le lien est porté par l'ADR : l'utilisateur n'a pas à le savoir). Possible tant que
 * la séance n'est ni tenue ni close, et tant qu'aucune issue n'a été posée.
 */
export const desinscrireAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeDesinscrireAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'desinscrireAdr', entree.adr)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'planifiee' && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const adr = await charger(deps.depot, entree.adr, 'adr')
      if (!adr.ok) return adr
      const inscription = adr.valeur.liens.find((l) => l.type === 'inscrit_a' && l.cible === entree.revue)
      if (inscription === undefined) return err(validation('adr', 'lien_introuvable'))
      if (inscription.type === 'inscrit_a' && (inscription.issue ?? null) !== null) return err(validation('adr', 'lien_decision_prise'))
      const ecrit = await enregistrer(deps, { ...adr.valeur, liens: sansLienVers(adr.valeur.liens, 'inscrit_a', entree.revue) }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Adr) : ecrit
    })
  }

export type EntreeDeciderAdr = {
  id: AdrId
  /** Revue dont l'ordre du jour est validé ; **absente : décision hors séance** (accepte, refuse ou complément seulement). */
  revue?: RevId | undefined
  issue: IssueDecision
  /** Pourquoi : obligatoire pour toute issue, tracé avec l'auteur, la date et la revue. */
  motif: string
  /** Nouvelle date de revue d'une dérogation maintenue (obligatoire pour la maintenir, postérieure à la séance). */
  dateRevue?: DateIso | undefined
  /** Tâches d'instruction complémentaire : **au moins une** quand la décision est reportée ou qu'un complément est demandé. */
  taches?: readonly NouvelleTache[] | undefined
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
  async (entree: EntreeDeciderAdr): Promise<Result<Adr, ErreurCommande>> => {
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
      const adr = await charger(deps.depot, entree.id, 'adr')
      if (!adr.ok) return adr
      const revue = entree.revue === undefined ? undefined : await charger(deps.depot, entree.revue, 'revue')
      if (revue !== undefined && !revue.ok) return revue
      if (revue !== undefined && revue.ok && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const inscription = entree.revue === undefined ? undefined : adr.valeur.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === entree.revue)
      if (entree.revue !== undefined) {
        if (inscription === undefined) return err({ code: 'objet_introuvable', id: entree.revue })
        if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: inscription.issue })
      }
      if (!estDecidable(adr.valeur)) return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })

      const vers = issue === 'accepte' ? 'accepte' : issue === 'refuse' ? 'refuse' : adr.valeur.statut
      const passage = verifierTransition('adr', adr.valeur.statut, vers)
      if (!passage.ok) return passage
      const aujourdhui = deps.horloge.aujourdhui()
      const dateSeance = revue !== undefined && revue.ok ? revue.valeur.date : aujourdhui

      // Dérogation : l'ADR qui déroge doit porter la date de revue (lien `accepte`) ; la maintenir demande une nouvelle date.
      let liens = adr.valeur.liens.map((l) => (inscription !== undefined && l === inscription ? { ...inscription, issue } : l))
      const derogue = adr.valeur.liens.some((l) => l.type === 'agit_sur' && l.action === 'deroge')
      const porteDateRevue = adr.valeur.liens.some((l) => l.type === 'accepte')
      if (issue === 'accepte' && (derogue || porteDateRevue)) {
        if (!porteDateRevue) return err(validation('liens', 'derogation_sans_date_revue'))
        if (adr.valeur.statut === 'accepte' && entree.dateRevue === undefined) return err(validation('dateRevue', 'date_revue_requise'))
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
      if (issue === 'accepte' && adr.valeur.statut === 'propose') {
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
      const contexte = { date: aujourdhui, auteur: decideur }
      const nature = { nature: 'issue' as const, vers, issue, revue: entree.revue ?? null, motif: motif.valeur }
      const decide = await preparer(deps, {
        ...adr.valeur,
        statut: vers,
        liens,
        trace: [...adr.valeur.trace, evenementAdr(adr.valeur, contexte, nature)],
        taches: tachesDeDecision(adr.valeur.taches, nouvelles, { ...contexte, revue: entree.revue ?? null, issue }),
        ...(vers !== adr.valeur.statut ? { dateDecision: aujourdhui, validePar: decideur } : {}),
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
      return ok(ecrit.valeur as Adr)
    })
  }

export type EntreeRemplacerAdr = { id: AdrId; remplacePar: AdrId }

/** L'ADR `remplacePar` (déjà accepté) remplace l'ADR accepté `id` : lien `remplace` posé dans le nouveau, l'ancien passe à remplacé. */
export const remplacerAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeRemplacerAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'remplacerAdr', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.id === entree.remplacePar) return err({ code: 'lien_vers_soi_meme', lien: 'remplace', cible: entree.id })
    return enEcriture(async () => {
      const ancien = await charger(deps.depot, entree.id, 'adr')
      if (!ancien.ok) return ancien
      const nouveau = await charger(deps.depot, entree.remplacePar, 'adr')
      if (!nouveau.ok) return nouveau
      if (nouveau.valeur.statut !== 'accepte') return err({ code: 'etat_incompatible', id: nouveau.valeur.id, statut: nouveau.valeur.statut })
      if (ancien.valeur.statut !== 'accepte') return err({ code: 'etat_incompatible', id: ancien.valeur.id, statut: ancien.valeur.statut })
      const lie = await enregistrer(
        deps,
        { ...nouveau.valeur, liens: [...sansLienVers(nouveau.valeur.liens, 'remplace', entree.id), { type: 'remplace', cible: entree.id }] },
        auteur,
      )
      if (!lie.ok) return lie
      const remplace = await enregistrer(deps, { ...ancien.valeur, statut: 'remplace', trace: [...ancien.valeur.trace, evenementAdr(ancien.valeur, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: 'remplace', motif: `Remplacé par ${entree.remplacePar}` })] }, auteur)
      return remplace.ok ? ok(remplace.valeur as Adr) : remplace
    })
  }
