import type { Role } from '@cadre/domaine'
import type { Identite, Utilisateur } from '../ports/identite.ts'
import type { JournalAcces, RefusAcces } from '../ports/journal-acces.ts'

/** Identité de test : un utilisateur fixe, ou personne. */
export class IdentiteMemoire implements Identite {
  readonly #u: Utilisateur | undefined
  constructor(u?: Utilisateur) {
    this.#u = u
  }
  utilisateur(): Utilisateur | undefined {
    return this.#u
  }
  static avecRoles(id: string, ...roles: readonly Role[]): IdentiteMemoire {
    return new IdentiteMemoire({ id, roles })
  }
}

export class JournalAccesMemoire implements JournalAcces {
  readonly refus_: RefusAcces[] = []
  refus(refus: RefusAcces): void {
    this.refus_.push(refus)
  }
}
