import type { ErreurMetier, Result } from '@cadre/domaine'

/** `txt` (UX-E13-L3) : texte brut, un passage par paragraphe. */
export const FORMATS_LISIBLES = ['pptx', 'docx', 'pdf', 'md', 'txt'] as const
export type FormatDocument = (typeof FORMATS_LISIBLES)[number]

/** Un passage du document : `repere` (« diapositive 6 », « § Cible », « p. 12 ») situe le texte pour la revue. */
export type PassageDocument = { readonly repere: string; readonly texte: string }
export type DocumentLu = { readonly format: FormatDocument; readonly passages: readonly PassageDocument[] }

/**
 * Lit le texte d'un document déposé. Le contenu est une donnée non fiable : l'adaptateur ne l'exécute jamais, plafonne
 * décompression et taille, et refuse (`import_refuse`) tout fichier hors liste, piégé, chiffré ou sans texte.
 */
export interface LecteurDocuments {
  lire(entree: { readonly nom: string; readonly octets: Uint8Array }): Result<DocumentLu, ErreurMetier>
}
