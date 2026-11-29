import type { Configuration } from '../ports/configuration.ts'

/** Configuration en mémoire, pour les tests. */
export class ConfigurationMemoire implements Configuration {
  readonly #valeurs: Readonly<Record<string, string | undefined>>
  constructor(valeurs: Readonly<Record<string, string | undefined>> = {}) {
    this.#valeurs = valeurs
  }
  async lire(cle: string): Promise<string | undefined> {
    const v = this.#valeurs[cle]
    return v === undefined || v === '' ? undefined : v
  }
}
