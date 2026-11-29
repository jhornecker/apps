import type { ErreurMetier, LotId, LotImport, Result } from '@cadre/domaine'
import type { Langue, NomGabarit } from '../import/gabarits.ts'

/** Une cellule lue : jamais de formule ni d'objet, seulement la valeur. Les dates sont rendues en `AAAA-MM-JJ`. */
export type Cellule = string | number | boolean | null
export type Feuille = { readonly nom: string; readonly lignes: ReadonlyArray<readonly Cellule[]> }
export type Classeur = { readonly feuilles: readonly Feuille[] }

/** Lit un classeur en mode données seules ; retourne `import_refuse` pour tout fichier qui ne l'est pas. */
export interface LecteurClasseur {
  lire(octets: Uint8Array): Result<Classeur, ErreurMetier>
}

/** Produit les fichiers de gabarit, dans la langue demandée. */
export interface FabriqueGabarits {
  produire(nom: NomGabarit, langue: Langue): Uint8Array
}

/** Zone de préparation : lots d'import en attente de revue, hors du référentiel (ni indexés, ni historisés). */
export interface ZonePreparation {
  lire(id: LotId): Promise<LotImport | undefined>
  lister(): Promise<readonly LotImport[]>
  /** Crée ou remplace un lot. */
  ecrire(lot: LotImport): Promise<void>
}
