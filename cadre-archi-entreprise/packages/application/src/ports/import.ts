import type { ErreurMetier, LotId, LotImport, Result } from '@cadre/domaine'
import type { FeuilleGabarit, Langue, NomGabarit, OptionsGabarit } from '../import/gabarits.ts'

/** Une cellule lue : jamais de formule ni d'objet, seulement la valeur. Les dates sont rendues en `AAAA-MM-JJ`. */
export type Cellule = string | number | boolean | null
export type Feuille = { readonly nom: string; readonly lignes: ReadonlyArray<readonly Cellule[]> }
export type Classeur = { readonly feuilles: readonly Feuille[] }

/** Lit un classeur en mode données seules ; retourne `import_refuse` pour tout fichier qui ne l'est pas. */
export interface LecteurClasseur {
  lire(octets: Uint8Array): Result<Classeur, ErreurMetier>
}

/** Écrit un classeur en octets (xlsx) : cellules texte, nombre ou booléen, jamais de formule. */
export interface EcrivainClasseur {
  ecrire(classeur: Classeur): Uint8Array
}

/** Produit les fichiers de gabarit, dans la langue demandée. */
export interface FabriqueGabarits {
  /** `options.budget` faux : les colonnes de l'extension Budget sont retirées (extension inactive). */
  produire(nom: NomGabarit, langue: Langue, options?: OptionsGabarit): Uint8Array
  /** Feuille de données remplie (valeurs seulement, données à partir de la ligne 3), précédée de sa feuille d'aide (UX-E10-F14). */
  remplir(feuille: FeuilleGabarit, lignes: ReadonlyArray<readonly Cellule[]>, langue: Langue): Uint8Array
}

/** Zone de préparation : lots d'import en attente de revue, hors du référentiel (ni indexés, ni historisés). */
export interface ZonePreparation {
  lire(id: LotId): Promise<LotImport | undefined>
  /** Lots lisibles ; un lot illisible n'y figure pas, mais son ID reste dans `identifiants`. */
  lister(): Promise<readonly LotImport[]>
  /** Tous les ID de lots présents, lisibles ou non : la numérotation ne reprend jamais celui d'un lot corrompu. */
  identifiants(): Promise<readonly string[]>
  /** Crée un nouveau lot ; lève une exception si l'ID existe déjà (jamais d'écrasement). */
  creer(lot: LotImport): Promise<void>
  /** Remplace un lot existant. */
  ecrire(lot: LotImport): Promise<void>
}
