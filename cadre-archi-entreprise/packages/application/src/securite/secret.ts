const INSPECT = Symbol.for('nodejs.util.inspect.custom')
const MASQUE = '[secret]'

/** Valeur sensible : ne se laisse ni afficher, ni sérialiser, ni inspecter. Seul `reveler()` la donne. */
export class Secret {
  readonly #valeur: string
  constructor(valeur: string) {
    this.#valeur = valeur
  }
  reveler(): string {
    return this.#valeur
  }
  toString(): string {
    return MASQUE
  }
  toJSON(): string {
    return MASQUE
  }
  [INSPECT](): string {
    return MASQUE
  }
}
