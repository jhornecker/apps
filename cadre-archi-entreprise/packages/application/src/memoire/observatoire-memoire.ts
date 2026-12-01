import type { EvenementObservabilite, TypeEvenement } from '@cadre/domaine'
import type { InstantaneMesures, Observatoire } from '../ports/observabilite.ts'

/** Double de test : garde toutes les mesures, sans borne. */
export class ObservatoireMemoire implements Observatoire {
  readonly evenements: EvenementObservabilite[] = []
  tronque: readonly TypeEvenement[] = []
  constructor(private readonly demarreLe = '2026-12-01T08:00:00.000Z') {}
  enregistrer(evenement: EvenementObservabilite): void {
    this.evenements.push(evenement)
  }
  instantane(): InstantaneMesures {
    return { demarreLe: this.demarreLe, evenements: [...this.evenements], tronque: this.tronque }
  }
}
