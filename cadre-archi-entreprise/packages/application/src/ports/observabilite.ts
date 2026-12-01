import type { EvenementObservabilite, TypeEvenement } from '@cadre/domaine'
import type { Horloge } from './horloge.ts'
import type { Journal } from './journal.ts'

/** Enregistre une mesure. Ne lève jamais et ne bloque jamais l'opération mesurée. */
export interface Mesures {
  enregistrer(evenement: EvenementObservabilite): void
}

export type InstantaneMesures = {
  /** Instant de démarrage du collecteur (les mesures repartent de zéro à chaque démarrage). */
  readonly demarreLe: string
  readonly evenements: readonly EvenementObservabilite[]
  /** Types dont un anneau a débordé : des mesures plus anciennes ont été écartées. */
  readonly tronque: readonly TypeEvenement[]
}

export interface LectureMesures {
  instantane(): InstantaneMesures
}

export interface Observatoire extends Mesures, LectureMesures {}

/** Ce que le serveur et les décorateurs reçoivent pour observer. */
export type Telemetrie = { readonly mesures: Mesures; readonly journal: Journal; readonly horloge: Horloge }
