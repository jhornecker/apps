import type { JournalSynchronisation } from '@cadre/domaine'

/**
 * Journal des synchronisations des technologies (UX-E10-F05, RG-EOL-06) : les derniers passages, plus récent en tête.
 * `dernier` ne lève jamais pour un contenu invalide (aucun journal).
 */
export interface JournalSynchronisationPort {
  dernier(): Promise<JournalSynchronisation | null>
  ajouter(journal: JournalSynchronisation): Promise<void>
}
