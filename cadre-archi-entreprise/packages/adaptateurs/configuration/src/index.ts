import type { Configuration } from '@cadre/application'

/** Variables d'environnement (l'environnement est injecté : `process.env` à la composition). */
export class ConfigurationEnv implements Configuration {
  readonly #env: Readonly<Record<string, string | undefined>>
  constructor(env: Readonly<Record<string, string | undefined>>) {
    this.#env = env
  }
  async lire(cle: string): Promise<string | undefined> {
    const v = this.#env[cle]
    return v === undefined || v.trim() === '' ? undefined : v
  }
}

/**
 * Point d'extension vault : chaîne des sources, la première qui répond gagne.
 * Un vault est une source de plus (`new ConfigurationComposee([vault, env])`), sans toucher au reste.
 */
export class ConfigurationComposee implements Configuration {
  readonly #sources: readonly Configuration[]
  constructor(sources: readonly Configuration[]) {
    this.#sources = sources
  }
  async lire(cle: string): Promise<string | undefined> {
    for (const source of this.#sources) {
      const v = await source.lire(cle)
      if (v !== undefined) return v
    }
    return undefined
  }
}
