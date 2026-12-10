import type { ErreurMetier, LotId, LotImport, Result } from '@cadre/domaine'
import type { FeuilleGabarit, Langue, NomGabarit, OptionsGabarit } from '../import/gabarits.ts'

/** Une cellule lue : jamais de formule ni d'objet, seulement la valeur. Les dates sont rendues en `AAAA-MM-JJ`. */
export type Cellule = string | number | boolean | null
/**
 * `masquee` et `colonnesMasquees` (UX-E13-L5) : une feuille ou des colonnes (rang à partir de 1) masquées dans le classeur ; leur contenu est tout de même lu,
 * c'est à l'appelant de les ignorer (une colonne masquée n'est jamais utilisée). `formulesSansValeur` : cellules à formule dont Excel n'a laissé aucune valeur en
 * cache (ou une erreur), lues `null` et **comptées** ; absent hors du mode `valeur_en_cache`.
 */
export type Feuille = {
  readonly nom: string
  readonly lignes: ReadonlyArray<readonly Cellule[]>
  readonly masquee?: boolean
  readonly colonnesMasquees?: readonly number[]
  /** UX-E13-L6 : rangs (à partir de 1) des lignes masquées, jamais transcrites ; absent : aucune. Donné par le lecteur xlsx (attribut `hidden`). */
  readonly lignesMasquees?: readonly number[]
  readonly formulesSansValeur?: number
}
export type Classeur = { readonly feuilles: readonly Feuille[] }

/**
 * Options de lecture. `formules: 'refuser'` (défaut : la collecte, la notation et les gabarits ne changent pas) refuse tout classeur qui porte une formule ;
 * `'valeur_en_cache'` (source libre, UX-E13-L5, D-L5-3) lit **la valeur calculée par Excel, jamais la formule** : la formule n'est jamais évaluée, une formule
 * sans valeur ou en erreur donne `null` et est comptée (`Feuille.formulesSansValeur`). Macros, liens externes et archives démesurées restent refusés dans les deux modes.
 */
export type OptionsLecture = { readonly formules?: 'refuser' | 'valeur_en_cache' }

/** Lit un classeur en mode données seules ; retourne `import_refuse` pour tout fichier qui ne l'est pas. */
export interface LecteurClasseur {
  lire(octets: Uint8Array, options?: OptionsLecture): Result<Classeur, ErreurMetier>
}

/**
 * Mise en forme d'un classeur écrit (UX-E13-L5, fichier d'arbitrage) : cellules surlignées (un seul style, défini par l'écrivain), listes de validation par plage
 * (`source` : une plage de la feuille `listes`, ex. `'listes'!$A$2:$A$40` ; **la seule formule que le fichier contient**), largeurs de colonne en caractères.
 * Rang de ligne et de colonne à partir de 1 (la ligne 1 est celle des clés).
 */
export type MiseEnForme = {
  readonly surlignees: readonly { readonly feuille: string; readonly ligne: number; readonly colonne: number }[]
  readonly listes: readonly { readonly feuille: string; readonly plage: string; readonly source: string }[]
  readonly largeurs?: readonly { readonly feuille: string; readonly colonne: number; readonly largeur: number }[]
}

/** Écrit un classeur en octets (xlsx) : cellules texte, nombre ou booléen, jamais de formule (hors les listes de validation de `MiseEnForme`). */
export interface EcrivainClasseur {
  ecrire(classeur: Classeur, mise?: MiseEnForme): Uint8Array
}

/** Écrit un tableau en csv (UTF-8 avec BOM, séparateur « ; ») : valeurs seulement, le texte « injectable » est neutralisé comme dans le classeur xlsx. */
export interface EcrivainCsv {
  ecrire(lignes: ReadonlyArray<readonly Cellule[]>): Uint8Array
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
