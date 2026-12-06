import type { CycleSource, ErreurSourceCycleDeVie, ProduitEndoflife, Result } from '@cadre/domaine'

/**
 * Source externe des cycles de vie (UX-E10-F05, RG-EOL-01) : endoflife.date en HTTP, `aucune` (désactivée), mémoire (tests).
 * Ne reçoit qu'un nom de produit public (`nodejs`) ; rend les versions validées et traduites (`lireReponseEndoflife`) ou une erreur.
 */
export interface SourceCycleDeVie {
  /** Faux : synchronisation désactivée par l'administrateur (aucun appel ne part). */
  readonly actif: boolean
  lireProduit(produit: ProduitEndoflife): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>>
}
