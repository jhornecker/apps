import { CLES_BUDGET_INITIATIVE, err, ExerciceId, ok, Objet, type ErreurMetier, type ObjetId, type Result } from '@cadre/domaine'
import { budgetActif, initiativeSansBudget, type DepsExtensions } from '../extensions.ts'
import type { DepotObjets, ErreurStockage, Version } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Index } from '../ports/index-objets.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import { comparerObjets, type Comparaison } from './comparer.ts'

/** Référence de la version courante, pour comparer avec la version enregistrée. */
export const COURANTE = 'courante'

/** Extension Budget inactive : l'exercice n'existe pas (aucune trace, même dans l'historique). */
const exerciceMasque = (deps: DepsExtensions, id: ObjetId): boolean => !budgetActif(deps) && ExerciceId.safeParse(id).success

/** Extension Budget inactive : une initiative ne porte aucune clé budget. */
const sansBudget = (deps: DepsExtensions, objet: Objet): Objet => (objet.type === 'initiative' && !budgetActif(deps) ? initiativeSansBudget(objet) : objet)

export const listerVersions =
  (deps: { depot: DepotObjets } & DepsSecurite & DepsExtensions) =>
  async (entree: { id: ObjetId }): Promise<Result<readonly Version[], ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'listerVersions', entree.id)
    if (!acces.ok) return acces
    if (exerciceMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
    const courant = await deps.depot.lire(entree.id)
    const versions = await deps.depot.versions(entree.id)
    // Un objet supprimé garde son historique lisible.
    return courant.ok || versions.length > 0 ? ok(versions) : err(courant.erreur)
  }

const lireRef = (depot: DepotObjets, id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> =>
  ref === COURANTE ? depot.lire(id) : depot.lireVersion(id, ref)

export const comparerVersions =
  (deps: { depot: DepotObjets } & DepsSecurite & DepsExtensions) =>
  async (entree: { id: ObjetId; refA: string; refB: string }): Promise<Result<Comparaison, ErreurStockage | ErreurMetier>> => {
    const acces = autoriser(deps, 'comparerVersions', entree.id)
    if (!acces.ok) return acces
    if (exerciceMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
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
    if (exerciceMasque(deps, entree.id)) return err({ code: 'objet_introuvable', id: entree.id })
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
        const evt = { date: deps.horloge.aujourdhui(), auteur, nature: 'transition' as const, issue: null, de: adr.statut, vers: restauree.statut, revue: null, motif: `Version restaurée (${entree.ref})` }
        restauree = { ...restauree, trace: [...adr.trace, evt], taches: adr.taches, validePar: adr.validePar }
      }
    }
    const ecrit = await deps.depot.ecrire(restauree, auteur)
    if (!ecrit.ok) return ecrit
    await deps.index.indexer(ecrit.valeur)
    return ok(sansBudget(deps, ecrit.valeur))
  }
