import type { Horloge } from '@cadre/application'

/**
 * Horloge de la maquette : le jeu fictif date de fin novembre 2026. Elle part d'un instant réglable (`regler`) puis s'écoule normalement, de sorte que
 * les écritures faites pendant la démonstration se suivent dans l'historique.
 */
export class HorlogeMaquette implements Horloge {
  #base: number
  #depart = Date.now()
  constructor(instant: string) {
    this.#base = Date.parse(instant)
  }
  regler(instant: string): void {
    this.#base = Date.parse(instant)
    this.#depart = Date.now()
  }
  maintenant(): string {
    return new Date(this.#base + (Date.now() - this.#depart)).toISOString()
  }
  aujourdhui(): string {
    return this.maintenant().slice(0, 10)
  }
}
