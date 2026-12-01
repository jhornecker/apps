import type { ChampsJournal } from '@cadre/domaine'

export type NiveauJournal = 'erreur' | 'avertissement' | 'info'

/** Journal structuré : une ligne par événement, champs plats. Jamais de secret ni de donnée personnelle (l'adaptateur assainit). */
export interface Journal {
  ecrire(niveau: NiveauJournal, evenement: string, champs?: ChampsJournal): void
}
