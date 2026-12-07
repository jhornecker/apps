import type { Result } from '@cadre/domaine'

/** Erreurs d'un dépôt de documents figés : codes neutres, retournés (jamais levés). */
export type ErreurFige =
  | { readonly code: 'objet_deja_existant'; readonly id: string }
  | { readonly code: 'fichier_invalide'; readonly id: string; readonly detail: string }
  | { readonly code: 'chemin_hors_racine'; readonly id: string }

/** Ce qu'un adaptateur attend d'un schéma de validation (un schéma zod du domaine convient tel quel). */
export type SchemaDocument<T> = { safeParse(valeur: unknown): { readonly success: true; readonly data: T } | { readonly success: false } }

/** ID d'un document figé : `CMP-AAAA-NN` ou `CLI-AAAA-NN` (ni `/`, ni `.`) : un ID qui n'a pas cette forme ne désigne aucun fichier. */
export const ID_DOCUMENT_FIGE = /^(?:CMP|CLI)-\d{4}-\d{2,}$/

/**
 * Documents **écrits une fois** : les clichés (snapshots d'exercice). Jamais modifiés, jamais supprimés, jamais indexés comme source
 * de vérité (ADR projet « scénarios, compositions et clichés », UX-E12-L3). `ajouter` refuse d'écraser ; `lire` rend `undefined` pour un ID
 * invalide, absent ou dont le fichier est illisible ; `lister` ignore les fichiers invalides.
 */
export interface DepotDocumentsFiges<T extends { readonly id: string }> {
  lister(): Promise<readonly T[]>
  lire(id: string): Promise<T | undefined>
  ajouter(document: T): Promise<Result<T, ErreurFige>>
}
