import type { JournalSynchronisation } from '@cadre/domaine'

/** Lecture du journal : le dernier passage (ou aucun) ; `journal_invalide` si le contenu est illisible (il n'est alors jamais écrasé). */
export type LectureJournalSynchronisation = { readonly dernier: JournalSynchronisation | null; readonly erreur: 'journal_invalide' | null }

/**
 * Journal des synchronisations des technologies (UX-E10-F05, RG-EOL-06) : les derniers passages, plus récent en tête.
 * `lire` ne lève jamais pour un contenu invalide : il le signale (`journal_invalide`).
 */
export interface JournalSynchronisationPort {
  lire(): Promise<LectureJournalSynchronisation>
  ajouter(journal: JournalSynchronisation): Promise<void>
}
