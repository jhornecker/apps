import {
  compareDatesIso,
  err,
  ok,
  typeDepuisId,
  verifierTransition,
  type ActionRevue,
  type Adr,
  type AdrId,
  type DateIso,
  type IniId,
  type Lien,
  type Revue,
  type RevId,
  type Result,
} from '@cadre/domaine'
import { CORPS_MAX } from './modifier-objet.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, enregistrer, estDecidable, preparer, prochainIdRevue, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { dateProposition } from '../historique/proposition.ts'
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

export type RaisonSujet = 'requis_avant' | 'propose_ancien' | 'derogation_echue' | 'nc_majeure' | 'reporte_precedent'

/** Un sujet proposé pour l'ordre du jour. */
export type SujetPropose = {
  type: 'adr' | 'initiative'
  id: string
  /** Libellé de l'objet, pour ne jamais afficher un ID seul. */
  titre: string
  raisons: readonly RaisonSujet[]
  /** Statut de l'ADR (état de préparation : brouillon, proposé…) ; absent pour une initiative. */
  statut?: string
  /** Jours depuis la dernière modification de l'ADR proposé. */
  attenteJours?: number
  /** Nombre de fois où l'ADR a déjà été reporté. */
  reports: number
  /** Tâches d'instruction complémentaire encore à faire (ADR reporté ou complément demandé) : à regarder avant de le remettre à l'ordre du jour. */
  tachesOuvertes: number
  /** Reporté au moins deux fois : à signaler. */
  signale: boolean
  /** Objets d'origine (NC majeures pour une initiative). */
  references: readonly string[]
}

const JOUR_MS = 86_400_000
const joursEntre = (a: DateIso, b: DateIso): number => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / JOUR_MS))

/**
 * Propose les sujets de l'ordre du jour, sans rien écrire :
 * - ADR requis avant cette revue, avant une revue passée (donc dépassée sans décision), avant une date échue, ou avant
 *   la fin de l'instruction d'une initiative encore en instruction ou en arbitrage — même s'ils ne sont pas prêts ;
 * - ADR proposés, signalés (reportés au moins deux fois) d'abord, puis du plus ancien au plus récent ;
 * - dérogations échues dont la NC n'est pas levée ;
 * - initiatives actives portant une NC majeure ouverte.
 * L'architecte choisit ; un ADR déjà inscrit à une autre revue planifiée n'est pas écarté.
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
    const dateRevue = revue.valeur.date
    const dateDeRevue = new Map((await deps.depot.lister('revue')).map((r) => [r.id as string, r.type === 'revue' ? r.date : dateRevue]))
    const initiativesLues = await deps.depot.lister('initiative')
    const statutInitiative = new Map(initiativesLues.map((i) => [i.id as string, i.statut]))
    const titreInitiative = new Map(initiativesLues.map((i) => [i.id as string, i.titre]))
    const statutNc = new Map((await deps.depot.lister('nc')).map((n) => [n.id as string, n.statut]))

    const sujets = new Map<string, { sujet: SujetPropose; raisons: Set<RaisonSujet>; refs: Set<string> }>()
    const noter = (base: Omit<SujetPropose, 'raisons' | 'references'>, raison: RaisonSujet, reference?: string): void => {
      const courant = sujets.get(base.id) ?? { sujet: { ...base, raisons: [], references: [] }, raisons: new Set<RaisonSujet>(), refs: new Set<string>() }
      courant.raisons.add(raison)
      if (reference !== undefined) courant.refs.add(reference)
      sujets.set(base.id, courant)
    }
    const requisAvant = (adr: Adr): boolean =>
      adr.liens.some((l) => {
        if (l.type !== 'decide_pour' || l.requisAvant === null) return false
        if (l.requisAvant === 'fin_instruction') {
          const s = statutInitiative.get(l.cible)
          return s === 'en_instruction' || s === 'en_arbitrage'
        }
        const revueCible = dateDeRevue.get(l.requisAvant)
        if (revueCible !== undefined) return l.requisAvant === revue.valeur.id || compareDatesIso(revueCible, dateRevue) < 0
        return compareDatesIso(l.requisAvant as DateIso, dateRevue) <= 0
      })

    for (const adr of await deps.depot.lister('adr')) {
      if (adr.type !== 'adr') continue
      const reports = adr.liens.filter((l) => l.type === 'inscrit_a' && l.issue === 'reporte').length
      const base = { type: 'adr' as const, id: adr.id, titre: adr.titre, statut: adr.statut, reports, signale: reports >= 2, tachesOuvertes: adr.taches.filter((t) => t.statut === 'todo').length }
      const enCours = adr.statut === 'brouillon' || adr.statut === 'propose'
      if (enCours && requisAvant(adr)) noter(base, 'requis_avant')
      const derniere = adr.liens.filter((l): l is Extract<Lien, { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.issue !== null).at(-1)
      // Un ADR reporté ou en attente de complément revient à l'ordre du jour suivant : on le dit.
      if (enCours && (derniere?.issue === 'reporte' || derniere?.issue === 'complement_demande')) noter(base, 'reporte_precedent')
      if (adr.statut === 'propose') noter({ ...base, attenteJours: joursEntre(await dateProposition(deps.depot, adr), jour) }, 'propose_ancien')
      const echue = adr.statut === 'accepte' && adr.liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, dateRevue) <= 0 && statutNc.get(l.cible) !== 'levee')
      if (echue) noter(base, 'derogation_echue')
    }
    for (const nc of await deps.depot.lister('nc')) {
      if (nc.type !== 'nc' || nc.gravite !== 'majeure' || nc.statut !== 'ouverte') continue
      for (const l of nc.liens) {
        const statut = l.type === 'concerne' ? statutInitiative.get(l.cible) : undefined
        if (statut === undefined || statut === 'cloturee' || statut === 'abandonnee') continue
        noter({ type: 'initiative', id: l.cible, titre: titreInitiative.get(l.cible) ?? '', reports: 0, signale: false, tachesOuvertes: 0 }, 'nc_majeure', nc.id)
      }
    }

    const liste = [...sujets.values()].map(({ sujet, raisons, refs }) => ({ ...sujet, raisons: [...raisons], references: [...refs] }))
    // Signalés d'abord, puis du plus ancien au plus récent ; les initiatives (sans attente) à la suite.
    liste.sort((a, b) => Number(b.signale) - Number(a.signale) || (b.attenteJours ?? -1) - (a.attenteJours ?? -1) || a.id.localeCompare(b.id))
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
      if (new Set(entree.sujets.map((s) => s.ordre)).size !== entree.sujets.length) return err(validation('sujets', 'ordre_en_double'))
      const initiatives: IniId[] = []
      for (const s of entree.sujets) {
        const type = typeDepuisId(s.id)
        if (type !== 'adr' && type !== 'initiative') return err(validation('sujets', 'sujet_invalide'))
        const lu = await deps.depot.lire(s.id)
        if (!lu.ok) return err({ code: 'objet_introuvable', id: s.id })
        if (lu.valeur.type === 'adr' && !estDecidable(lu.valeur)) return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
        if (lu.valeur.type === 'initiative' && (lu.valeur.statut === 'cloturee' || lu.valeur.statut === 'abandonnee')) {
          return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
        }
        if (type === 'initiative') initiatives.push(s.id as IniId)
      }

      // Tout est préparé (schéma, cohérence) avant la première écriture : un refus ne laisse aucune inscription à moitié faite.
      const adrNonPrets: AdrId[] = []
      const aEcrire = []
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
        const prepare = await preparer(deps, { ...adr, liens }, auteur)
        if (!prepare.ok) return prepare
        aEcrire.push(prepare.valeur)
      }
      const liensRevue: Lien[] = [...revue.valeur.liens.filter((l) => l.type !== 'traite'), ...initiatives.map((cible) => ({ type: 'traite' as const, cible, sujet: 'information' as const }))]
      const validee = await preparer(deps, { ...revue.valeur, statut: 'ordre_du_jour_valide', ordreDuJourValideLe: deps.horloge.aujourdhui(), liens: liensRevue }, auteur)
      if (!validee.ok) return validee
      for (const objet of [...aEcrire, validee.valeur]) await ecrireObjet(deps, objet, auteur)
      return ok({ revue: validee.valeur as Revue, adrNonPrets })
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
        // Un ADR devenu non décidable depuis son inscription (refusé, remplacé…) n'a plus besoin d'issue.
        if (estDecidable(adr) && adr.liens.some((l) => l.type === 'inscrit_a' && l.cible === revue.valeur.id && l.issue === null)) {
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

export type EntreeGererActionRevue =
  | { revue: RevId; operation: 'ajouter'; action: ActionRevue }
  | { revue: RevId; operation: 'modifier'; index: number; action: ActionRevue }
  | { revue: RevId; operation: 'retirer'; index: number }

/**
 * Ajoute, modifie ou supprime une action de suivi d'une revue (libellé, responsable, échéance, statut). Possible à tout moment,
 * revue close comprise : les actions vivent après la séance (on les passe à « fait »). Les actions sont désignées par leur rang
 * dans la liste ; le schéma de la revue valide chaque action ; sans changement réel, rien n'est écrit.
 */
export const gererActionRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererActionRevue): Promise<Result<Revue, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererActionRevue', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      const actuelles = revue.valeur.actions
      if (entree.operation !== 'ajouter' && (!Number.isInteger(entree.index) || entree.index < 0 || entree.index >= actuelles.length)) {
        return err(validation('index', 'action_introuvable'))
      }
      const actions: readonly ActionRevue[] =
        entree.operation === 'ajouter'
          ? [...actuelles, entree.action]
          : entree.operation === 'modifier'
            ? actuelles.map((a, i) => (i === entree.index ? entree.action : a))
            : actuelles.filter((_, i) => i !== entree.index)
      const prepare = await preparer(deps, { ...revue.valeur, actions }, auteur)
      if (!prepare.ok) return prepare
      if (JSON.stringify(prepare.valeur.type === 'revue' ? prepare.valeur.actions : []) === JSON.stringify(actuelles)) return ok(revue.valeur)
      const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Revue) : ecrit
    })
  }

/**
 * Rédige ou corrige le compte rendu (corps markdown) d'une revue, à tout moment, revue close comprise : on corrige un compte
 * rendu après la séance. Plafonné comme tout corps ; sans changement réel, rien n'est écrit.
 */
export const redigerCompteRendu =
  (deps: DepsEcriture) =>
  async (entree: { revue: RevId; compteRendu: string }): Promise<Result<Revue, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerCompteRendu', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.compteRendu.length > CORPS_MAX) return err(validation('compteRendu', 'trop_long'))
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      if ((revue.valeur.corps ?? '') === entree.compteRendu) return ok(revue.valeur)
      const ecrit = await enregistrer(deps, { ...revue.valeur, corps: entree.compteRendu }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Revue) : ecrit
    })
  }
