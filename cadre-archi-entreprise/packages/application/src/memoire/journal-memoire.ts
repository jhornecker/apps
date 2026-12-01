import type { ChampsJournal } from '@cadre/domaine'
import type { Journal, NiveauJournal } from '../ports/journal.ts'

export class JournalMemoire implements Journal {
  readonly lignes: { niveau: NiveauJournal; evenement: string; champs: ChampsJournal }[] = []
  ecrire(niveau: NiveauJournal, evenement: string, champs: ChampsJournal = {}): void {
    this.lignes.push({ niveau, evenement, champs })
  }
}
