import { err, ok, ProduitEndoflife, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from './commun.ts'
import { reglageSynchronisation, type DepsCycleDeVie } from './synchroniser-technologies.ts'
import type { DepsSeuilsNotation } from '../requetes/notation.ts'

/**
 * Liste officielle des produits d'endoflife.date vue par l'application (UX-E10-F15, LLD N15-1, N15-3) : `verifiee` (liste connue, éventuellement
 * ancienne) ou `libre` (mode libre : saisie validée au motif seulement, `verifie: false`).
 */
export type ListeProduits =
  | { readonly etat: 'verifiee'; readonly produits: readonly string[]; readonly lueLe: string; readonly ancienne: boolean }
  | { readonly etat: 'libre'; readonly raison: 'desactivee' | 'indisponible' }

/**
 * Lit la liste officielle. Aucun appel à `listerProduits` quand la source est absente ou inactive (`CADRE_ENDOFLIFE=inactif`) ou que le
 * réglage `synchronisationAuto` est désactivé : mode libre, raison `desactivee` (N15-3). Un échec sans liste connue : `indisponible`.
 */
export const listeProduits =
  (deps: DepsCycleDeVie & DepsSeuilsNotation) =>
  async (): Promise<ListeProduits> => {
    const source = deps.sourceCycleDeVie
    if (source?.actif !== true) return { etat: 'libre', raison: 'desactivee' }
    if (!(await reglageSynchronisation(deps))) return { etat: 'libre', raison: 'desactivee' }
    const lue = await source.listerProduits()
    if (!lue.ok) return { etat: 'libre', raison: lue.erreur === 'desactive' ? 'desactivee' : 'indisponible' }
    return { etat: 'verifiee', produits: lue.valeur.produits, lueLe: lue.valeur.lueLe, ancienne: lue.valeur.ancienne }
  }

/** Valide un produit (N15-4) : le motif d'abord (`valeur_invalide`), puis la liste quand elle est disponible (`produit_inconnu_endoflife`). */
export const validerProduit = (liste: ListeProduits, produit: unknown): Result<ProduitEndoflife, ErreurCommande> => {
  const motif = ProduitEndoflife.safeParse(produit)
  if (!motif.success) return err(validation('produitEndoflife', 'valeur_invalide'))
  if (liste.etat === 'verifiee' && !liste.produits.includes(motif.data)) return err(validation('produitEndoflife', 'produit_inconnu_endoflife'))
  return ok(motif.data)
}
