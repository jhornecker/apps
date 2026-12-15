import { ACTIONS_BUDGET, changementsEntete, CHAMPS_BUDGET, CLES_BUDGET_INITIATIVE, err, ok, objetVisible, Objet, ObjetId as SchemaObjetId, type CanalSaisie, type ChangementChamp, type ErreurMetier, type NoteModification, type ObjetId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { noteAction, validation } from '../commandes/commun.ts'
import { budgetActif, extensionsActives, initiativeSansBudget, type DepsExtensions } from '../extensions.ts'
import type { DepotObjets, ErreurStockage, Version } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Index } from '../ports/index-objets.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import { comparerObjets, type Comparaison } from './comparer.ts'
import { transitionsDe } from './campagne.ts'
import { nomsDes, personnesDesChangements, type DepsNoms, type NomsAffiches } from '../requetes/noms.ts'

/** Référence de la version courante, pour comparer avec la version enregistrée. */
export const COURANTE = 'courante'

/**
 * Extension inactive : l'objet réservé à une extension (exercice, décision d'arbitrage budgétaire…) n'existe pas, même dans l'historique.
 * Pour un objet supprimé, on juge sur sa dernière version.
 */
const objetMasque = async (deps: { depot: DepotObjets } & DepsExtensions, id: ObjetId): Promise<boolean> => {
  let objet: Objet | undefined
  const courant = await deps.depot.lire(id)
  if (courant.ok) objet = courant.valeur
  else {
    const derniere = (await deps.depot.versions(id)).at(-1)
    const lue = derniere === undefined ? undefined : await deps.depot.lireVersion(id, derniere.ref)
    if (lue?.ok === true) objet = lue.valeur
  }
  return objet !== undefined && !objetVisible(objet as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps))
}

/** Une note posée par une action de l'extension Budget (ou liée à un snapshot) : sans l'extension, elle n'existe pas. */
const noteBudget = (note: NoteModification | null): boolean => note !== null && (note.snapshot !== null || ACTIONS_BUDGET.includes(note.action))

/** Extension Budget inactive : une initiative ne porte aucune clé budget. */
const sansBudget = (deps: DepsExtensions, objet: Objet): Objet => (objet.type === 'initiative' && !budgetActif(deps) ? initiativeSansBudget(objet) : objet)

type DepsListerVersions = { depot: DepotObjets } & DepsSecurite & DepsExtensions

export const listerVersions =
  (deps: DepsListerVersions) =>
  async (entree: { id: ObjetId }): Promise<Result<readonly Version[], ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'listerVersions', entree.id)
    if (!acces.ok) return acces
    if (await objetMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
    const courant = await deps.depot.lire(entree.id)
    const versions = await deps.depot.versions(entree.id)
    // Un objet supprimé garde son historique lisible.
    if (!courant.ok && versions.length === 0) return err(courant.erreur)
    return ok(budgetActif(deps) ? versions : versions.map((v) => (noteBudget(v.note) ? { ...v, note: null } : v)))
  }

const lireRef = (depot: DepotObjets, id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> =>
  ref === COURANTE ? depot.lire(id) : depot.lireVersion(id, ref)

export const comparerVersions =
  (deps: { depot: DepotObjets } & DepsSecurite & DepsExtensions) =>
  async (entree: { id: ObjetId; refA: string; refB: string }): Promise<Result<Comparaison, ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'comparerVersions', entree.id)
    if (!acces.ok) return acces
    if (await objetMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
    const a = await lireRef(deps.depot, entree.id, entree.refA)
    if (!a.ok) return a
    const b = await lireRef(deps.depot, entree.id, entree.refB)
    if (!b.ok) return b
    const comparaison = comparerObjets(a.valeur, b.valeur)
    if (budgetActif(deps) || a.valeur.type !== 'initiative') return ok(comparaison)
    const cles: readonly string[] = CLES_BUDGET_INITIATIVE
    return ok({ ...comparaison, champs: comparaison.champs.filter((c) => !cles.includes(c.champ)) })
  }

/** Restaure une version : écrit son contenu comme une nouvelle version (l'état courant part dans l'historique). */
export const restaurerVersion =
  (deps: { depot: DepotObjets; index: Index; horloge: Horloge } & DepsSecurite & DepsExtensions) =>
  async (entree: { id: ObjetId; ref: string }): Promise<Result<Objet, ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'restaurerVersion', entree.id)
    if (!acces.ok) return acces
    if (await objetMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
    const auteur = acces.valeur.id
    const version = await deps.depot.lireVersion(entree.id, entree.ref)
    if (!version.ok) return version
    const valide = Objet.safeParse({ ...version.valeur, modifieLe: deps.horloge.aujourdhui(), modifiePar: auteur })
    if (!valide.success) return err({ code: 'fichier_invalide', id: entree.id, detail: valide.error.message })
    let restauree = valide.data
    // Un ADR garde sa traçabilité : restaurer une version antérieure ne doit pas effacer les décisions, les tâches ni qui a validé.
    // L'état restauré est repris, la trace et les tâches courantes sont conservées, et la restauration est tracée.
    if (restauree.type === 'decision') {
      const courant = await deps.depot.lire(entree.id)
      if (courant.ok && courant.valeur.type === 'decision') {
        const adr = courant.valeur
        const evt = { date: deps.horloge.aujourdhui(), auteur, nature: 'transition' as const, issue: null, de: adr.statut, vers: restauree.statut, revue: null, pour: null, motif: `Version restaurée (${entree.ref})` }
        restauree = { ...restauree, trace: [...adr.trace, evt], taches: adr.taches, validePar: adr.validePar }
      }
    }
    const ecrit = await deps.depot.ecrire(restauree, auteur, noteAction('restaurerVersion'))
    if (!ecrit.ok) return ecrit
    await deps.index.indexer(ecrit.valeur)
    return ok(sansBudget(deps, ecrit.valeur))
  }

/** Une écriture d'un objet, telle que l'onglet Historique d'une fiche l'affiche. */
export type EntreeHistoriqueObjet = {
  readonly instant: string
  readonly auteur: string
  readonly horsApplication: boolean
  readonly note: NoteModification | null
  readonly changements: readonly ChangementChamp[]
  readonly corpsModifie: boolean
}

/** Historique d'un objet et noms (nom, direction) des personnes qui ont écrit ; un identifiant inconnu est absent de `noms`. */
export type HistoriqueObjet = { readonly entrees: readonly EntreeHistoriqueObjet[]; readonly noms: NomsAffiches }

const LIMITE_HISTORIQUE_OBJET = 200
const EntreeHistorique = z.strictObject({ id: SchemaObjetId, limite: z.number().int().min(1).max(LIMITE_HISTORIQUE_OBJET).optional() })

type TransitionObjet = Awaited<ReturnType<typeof transitionsDe>>[number]

/** Entrée d'historique d'une écriture, ou `null` si elle doit être écartée (clés budget seules, canal différent). */
const entreeDeTransition = (t: TransitionObjet, budget: boolean, canal: CanalSaisie | undefined): EntreeHistoriqueObjet | null => {
  const { changements, corpsModifie } = changementsEntete(t.avant, t.apres)
  const cles: readonly string[] = t.apres.type === 'initiative' ? CHAMPS_BUDGET.initiative : t.apres.type === 'decision' ? CHAMPS_BUDGET.decision : []
  const visibles = budget ? changements : changements.filter((c) => !cles.includes(c.champ))
  // Extension inactive : une écriture qui n'a touché que des clés budget ne laisse aucune trace.
  if (!budget && visibles.length === 0 && !corpsModifie && changements.length > 0) return null
  if (canal !== undefined && t.note?.canal !== canal) return null
  return { instant: t.instant, auteur: t.auteur, horsApplication: t.horsApplication, note: budget || !noteBudget(t.note) ? t.note : null, changements: visibles, corpsModifie }
}

/**
 * Historique d'un objet (RG-HIS-05) : pour chaque écriture, du plus récent au plus ancien, les champs de l'en-tête qui changent
 * (avant → après), la note (use case, motif, snapshot) et le signe d'un corps modifié. Un objet supprimé garde son historique ;
 * un objet jamais écrit est introuvable. Sans l'extension Budget : l'exercice est invisible, aucune clé budget ne sort.
 */
export const lireHistoriqueObjet =
  (deps: { depot: DepotObjets } & DepsSecurite & DepsExtensions & DepsNoms) =>
  /** `canal: 'assistant'` : ne garder que les écritures de l'assistant (UX-E13-L1, F03) ; le filtre précède la limite. */
  async (entree: { id: ObjetId; limite?: number | undefined; canal?: CanalSaisie | undefined }): Promise<Result<HistoriqueObjet, ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'lireHistoriqueObjet', entree.id)
    if (!acces.ok) return acces
    const lu = EntreeHistorique.safeParse({ id: entree.id, ...(entree.limite === undefined ? {} : { limite: entree.limite }) })
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    if (await objetMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
    const courant = await deps.depot.lire(entree.id)
    if (!courant.ok && (await deps.depot.versions(entree.id)).length === 0) return err(courant.erreur)
    const budget = budgetActif(deps)
    const entrees: EntreeHistoriqueObjet[] = []
    for (const t of (await transitionsDe(deps.depot, entree.id)).toReversed()) {
      const e = entreeDeTransition(t, budget, entree.canal)
      if (e !== null) entrees.push(e)
    }
    const rendues = entrees.slice(0, lu.data.limite ?? 100)
    return ok({ entrees: rendues, noms: await nomsDes(deps, [...rendues.map((e) => e.auteur), ...personnesDesChangements(rendues.flatMap((e) => e.changements))]) })
  }
