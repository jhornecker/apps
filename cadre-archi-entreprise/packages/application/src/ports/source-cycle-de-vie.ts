import type { CycleSource, ErreurSourceCycleDeVie, ProduitEndoflife, Result } from '@cadre/domaine'

/** Liste officielle des produits (UX-E10-F15) : noms triés, instant de la lecture, `ancienne` quand la dernière relecture a échoué (LLD N15-1). */
export type ListeProduitsLue = { readonly produits: readonly string[]; readonly lueLe: string; readonly ancienne: boolean }

/**
 * Source externe des cycles de vie (UX-E10-F05, RG-EOL-01) : endoflife.date en HTTP, `aucune` (désactivée), mémoire (tests).
 * Ne reçoit qu'un nom de produit public (`nodejs`) ; rend les versions validées et traduites (`lireReponseEndoflife`) ou une erreur.
 * UX-E10-F15 : `listerProduits` lit la liste officielle (`all.json`), en cache 24 h dans l'adaptateur HTTP.
 */
export interface SourceCycleDeVie {
  /** Faux : synchronisation désactivée par l'administrateur (aucun appel ne part). */
  readonly actif: boolean
  lireProduit(produit: ProduitEndoflife): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>>
  listerProduits(): Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>>
}
