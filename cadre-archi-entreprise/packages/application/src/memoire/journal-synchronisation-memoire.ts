import { MAX_JOURNAUX_SYNCHRONISATION, type JournalSynchronisation } from '@cadre/domaine'
import type { JournalSynchronisationPort } from '../ports/journal-synchronisation.ts'

/** Journal des synchronisations en mémoire (tests) : plus récent en tête, borné comme le fichier. */
export class JournalSynchronisationMemoire implements JournalSynchronisationPort {
  journaux: JournalSynchronisation[] = []

  dernier(): Promise<JournalSynchronisation | null> {
    return Promise.resolve(this.journaux[0] ?? null)
  }

  ajouter(journal: JournalSynchronisation): Promise<void> {
    this.journaux = [journal, ...this.journaux].slice(0, MAX_JOURNAUX_SYNCHRONISATION)
    return Promise.resolve()
  }
}
