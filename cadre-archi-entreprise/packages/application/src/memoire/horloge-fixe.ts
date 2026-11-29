import type { DateIso } from '@cadre/domaine'
import type { Horloge } from '../ports/horloge.ts'

/** Horloge de test : l'instant ne change que par `avancer`. */
export class HorlogeFixe implements Horloge {
  #ms: number
  constructor(depart = '2026-11-29T10:00:00.000Z') {
    this.#ms = Date.parse(depart)
  }
  avancer(secondes = 1): void {
    this.#ms += secondes * 1000
  }
  maintenant(): string {
    return new Date(this.#ms).toISOString()
  }
  aujourdhui(): DateIso {
    return this.maintenant().slice(0, 10) as DateIso
  }
}
