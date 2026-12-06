import { MAX_JOURNAUX_SYNCHRONISATION, type JournalSynchronisation } from '@cadre/domaine'
import type { JournalSynchronisationPort, LectureJournalSynchronisation } from '../ports/journal-synchronisation.ts'

/** Journal des synchronisations en mémoire (tests) : plus récent en tête, borné comme le fichier. `invalide` simule un fichier illisible. */
export class JournalSynchronisationMemoire implements JournalSynchronisationPort {
  journaux: JournalSynchronisation[] = []
  invalide = false

  lire(): Promise<LectureJournalSynchronisation> {
    return Promise.resolve(this.invalide ? { dernier: null, erreur: 'journal_invalide' } : { dernier: this.journaux[0] ?? null, erreur: null })
  }

  ajouter(journal: JournalSynchronisation): Promise<void> {
    if (this.invalide) return Promise.resolve()
    this.journaux = [journal, ...this.journaux].slice(0, MAX_JOURNAUX_SYNCHRONISATION)
    return Promise.resolve()
  }
}
