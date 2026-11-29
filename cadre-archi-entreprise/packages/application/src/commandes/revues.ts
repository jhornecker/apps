import {
  compareDatesIso,
  err,
  ok,
  typeDepuisId,
  verifierTransition,
  type ActionRevue,
  type AdrId,
  type DateIso,
  type IniId,
  type Lien,
  type Revue,
  type RevId,
  type Result,
} from '@cadre/domaine'
import { charger, creerAvecId, enEcriture, enregistrer, prochainIdRevue, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

export type EntreePlanifierRevue = {
  instance: Revue['instance']
  date: DateIso
  dureeMin: number
  membres?: readonly string[] | undefined
  titre?: string | undefined
}

/** Planifie une séance. L'ID est `REV-AAAA-NN` : numéro d'ordre de la séance dans l'année de sa date. */
export const planifierRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreePlanifierRevue): Promise<Result<Revue, ErreurCommande>> => {
    const acces = autoriser(deps, 'planifierRevue')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const id = await prochainIdRevue(deps.depot, entree.date.slice(0, 4))
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'revue', statut: 'planifiee', titre: entree.titre ?? `${entree.instance} ${entree.date}`, instance: entree.instance,
          date: entree.date, dureeMin: entree.dureeMin, membres: entree.membres ?? [], creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Revue) : ecrit
    })
  }

export type RaisonSujet = 'requis_avant' | 'propose_ancien' | 'derogation_echue' | 'nc_majeure'

/** Un sujet proposé pour l'ordre du jour. */
export type SujetPropose = {
  type: 'adr' | 'initiative'
  id: string
  raisons: readonly RaisonSujet[]
  /** Statut de l'ADR (état de préparation : brouillon, proposé…) ; absent pour une initiative. */
  statut?: string
  /** Jours depuis la dernière modification de l'ADR proposé. */
  attenteJours?: number
  /** Nombre de fois où l'ADR a déjà été reporté. */
  reports: number
  /** Reporté au moins deux fois : à signaler. */
  signale: boolean
  /** Objets d'origine (NC majeures pour une initiative). */
  references: readonly string[]
}

const JOUR_MS = 86_400_000
const joursEntre = (a: DateIso, b: DateIso): number => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / JOUR_MS))

/**
 * Propose les sujets de l'ordre du jour, sans rien écrire : ADR requis avant cette revue (même non prêts), ADR proposés
 * du plus ancien au plus récent, dérogations échues, initiatives portant une NC majeure ouverte. L'architecte choisit.
 */
export const proposerOrdreDuJour =
  (deps: DepsEcriture) =>
  async (entree: { revue: RevId }): Promise<Result<{ revue: RevId; sujets: readonly SujetPropose[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerOrdreDuJour', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'revue')
    if (!revue.ok) return revue
    if (revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const jour = deps.horloge.aujourdhui()
    const sujets = new Map<string, { sujet: SujetPropose; raisons: Set<RaisonSujet>; refs: Set<string> }>()
    const noter = (base: Omit<SujetPropose, 'raisons' | 'references'>, raison: RaisonSujet, reference?: string): void => {
      const courant = sujets.get(base.id) ?? { sujet: { ...base, raisons: [], references: [] }, raisons: new Set<RaisonSujet>(), refs: new Set<string>() }
      courant.raisons.add(raison)
      if (reference !== undefined) courant.refs.add(reference)
      sujets.set(base.id, courant)
    }

    const adrs = await deps.depot.lister('adr')
    for (const adr of adrs) {
      if (adr.type !== 'adr') continue
      const reports = adr.liens.filter((l) => l.type === 'inscrit_a' && l.issue === 'reporte').length
      const base = {
        type: 'adr' as const, id: adr.id, statut: adr.statut, reports, signale: reports >= 2,
        attenteJours: joursEntre(adr.modifieLe, jour),
      }
      const requis = adr.liens.some((l) => l.type === 'decide_pour' && l.requisAvant === revue.valeur.id)
      if (requis && (adr.statut === 'brouillon' || adr.statut === 'propose')) noter(base, 'requis_avant')
      if (adr.statut === 'propose') noter(base, 'propose_ancien')
      const echue = adr.statut === 'accepte' && adr.liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, revue.valeur.date) <= 0)
      if (echue) noter(base, 'derogation_echue')
    }
    for (const nc of await deps.depot.lister('nc')) {
      if (nc.type !== 'nc' || nc.gravite !== 'majeure' || nc.statut === 'levee') continue
      for (const l of nc.liens) {
        if (l.type === 'concerne' && typeDepuisId(l.cible) === 'initiative') noter({ type: 'initiative', id: l.cible, reports: 0, signale: false }, 'nc_majeure', nc.id)
      }
    }

    const liste = [...sujets.values()].map(({ sujet, raisons, refs }) => ({ ...sujet, raisons: [...raisons], references: [...refs] }))
    // Plus anciens d'abord ; les initiatives (sans attente) à la suite.
    liste.sort((a, b) => (b.attenteJours ?? -1) - (a.attenteJours ?? -1) || a.id.localeCompare(b.id))
    return ok({ revue: revue.valeur.id, sujets: liste })
  }

export type SujetOrdreDuJour = { id: AdrId | IniId; ordre: number; dureeMin?: number | undefined }
export type EntreeValiderOrdreDuJour = { revue: RevId; sujets: readonly SujetOrdreDuJour[] }

/**
 * Valide l'ordre du jour : la liste est celle de l'architecte. Les ADR retenus sont inscrits (ordre, durée), ceux inscrits
 * puis écartés sont désinscrits ; les initiatives retenues sont liées à la revue (`traite`). Retourne la revue et les ADR
 * requis avant cette séance qui ne sont pas prêts (brouillon), à signaler.
 */
export const validerOrdreDuJour =
  (deps: DepsEcriture) =>
  async (entree: EntreeValiderOrdreDuJour): Promise<Result<{ revue: Revue; adrNonPrets: readonly AdrId[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerOrdreDuJour', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      const passage = verifierTransition('revue', revue.valeur.statut, 'ordre_du_jour_valide')
      if (!passage.ok || revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })

      const retenus = new Map(entree.sujets.map((s) => [s.id as string, s]))
      if (retenus.size !== entree.sujets.length) return err(validation('sujets', 'sujet_en_double'))
      const initiatives: IniId[] = []
      for (const s of entree.sujets) {
        const type = typeDepuisId(s.id)
        if (type !== 'adr' && type !== 'initiative') return err(validation('sujets', 'sujet_invalide'))
        const lu = await deps.depot.lire(s.id)
        if (!lu.ok) return err({ code: 'objet_introuvable', id: s.id })
        if (lu.valeur.type === 'adr' && lu.valeur.statut !== 'propose' && lu.valeur.statut !== 'accepte') {
          return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
        }
        if (type === 'initiative') initiatives.push(s.id as IniId)
      }

      const adrNonPrets: AdrId[] = []
      for (const adr of await deps.depot.lister('adr')) {
        if (adr.type !== 'adr') continue
        const inscrit = adr.liens.find((l) => l.type === 'inscrit_a' && l.cible === revue.valeur.id)
        const retenu = retenus.get(adr.id)
        if (retenu === undefined && adr.statut === 'brouillon' && adr.liens.some((l) => l.type === 'decide_pour' && l.requisAvant === revue.valeur.id)) adrNonPrets.push(adr.id)
        if (retenu === undefined && inscrit === undefined) continue
        const autres: Lien[] = adr.liens.filter((l) => l !== inscrit)
        const liens: Lien[] =
          retenu === undefined
            ? autres
            : [...autres, { type: 'inscrit_a', cible: revue.valeur.id, ordre: retenu.ordre, dureeMin: retenu.dureeMin ?? null, issue: null }]
        const ecrit = await enregistrer(deps, { ...adr, liens }, auteur)
        if (!ecrit.ok) return ecrit
      }

      const liensRevue: Lien[] = [...revue.valeur.liens.filter((l) => l.type !== 'traite'), ...initiatives.map((cible) => ({ type: 'traite' as const, cible, sujet: 'information' as const }))]
      const validee = await enregistrer(
        deps,
        { ...revue.valeur, statut: 'ordre_du_jour_valide', ordreDuJourValideLe: deps.horloge.aujourdhui(), liens: liensRevue },
        auteur,
      )
      return validee.ok ? ok({ revue: validee.valeur as Revue, adrNonPrets }) : validee
    })
  }

export type EntreeCloreRevue = { revue: RevId; actions: readonly ActionRevue[]; compteRendu?: string | undefined }

/**
 * Clôt la séance : chaque ADR inscrit doit avoir une issue ; les actions (responsable, échéance) sont enregistrées ;
 * le compte rendu remplace le corps de la revue s'il est fourni. La séance passe par `tenue` puis `close`.
 */
export const cloreRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeCloreRevue): Promise<Result<Revue, ErreurCommande>> => {
    const acces = autoriser(deps, 'cloreRevue', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'ordre_du_jour_valide' && revue.valeur.statut !== 'tenue') {
        return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      }
      for (const adr of await deps.depot.lister('adr')) {
        if (adr.type !== 'adr') continue
        if (adr.liens.some((l) => l.type === 'inscrit_a' && l.cible === revue.valeur.id && l.issue === null)) {
          return err(validation(`adr.${adr.id}`, 'adr_sans_issue'))
        }
      }
      const tenue = verifierTransition('revue', revue.valeur.statut, 'tenue')
      const close = tenue.ok ? verifierTransition('revue', 'tenue', 'close') : tenue
      if (!close.ok) return close
      const ecrit = await enregistrer(
        deps,
        { ...revue.valeur, statut: 'close', actions: [...revue.valeur.actions, ...entree.actions], ...(entree.compteRendu === undefined ? {} : { corps: entree.compteRendu }) },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Revue) : ecrit
    })
  }
