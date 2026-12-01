import { assainirChampsJournal, type ChampsJournal } from '@cadre/domaine'
import type { Journal, NiveauJournal } from '@cadre/application'

const RANG: Readonly<Record<NiveauJournal, number>> = { erreur: 0, avertissement: 1, info: 2 }

export const NIVEAUX_JOURNAL: readonly NiveauJournal[] = ['erreur', 'avertissement', 'info']

/**
 * Journal structuré : une ligne JSON par événement (`instant`, `niveau`, `evenement`, puis les champs assainis). Les clés réservées ne
 * peuvent pas être écrasées par les champs. Une panne de la sortie est avalée : journaliser ne fait jamais échouer l'appelant.
 */
export class JournalJson implements Journal {
  constructor(private readonly options: { readonly sortie: (ligne: string) => void; readonly maintenant: () => string; readonly niveauMin?: NiveauJournal }) {}

  ecrire(niveau: NiveauJournal, evenement: string, champs: ChampsJournal = {}): void {
    if (RANG[niveau] > RANG[this.options.niveauMin ?? 'info']) return
    try {
      // Un champ ne peut pas écraser les clés réservées.
      const propres = Object.entries(assainirChampsJournal(champs)).filter(([k]) => k !== 'instant' && k !== 'niveau' && k !== 'evenement')
      this.options.sortie(JSON.stringify({ instant: this.options.maintenant(), niveau, evenement, ...Object.fromEntries(propres) }))
    } catch {
      // Sortie indisponible : rien à faire.
    }
  }
}
