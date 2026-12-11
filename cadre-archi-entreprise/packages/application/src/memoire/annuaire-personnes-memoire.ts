import type { AnnuairePersonnes, PersonneAffichee } from '../ports/annuaire-personnes.ts'

/** Annuaire des noms en mémoire, pour les tests et la maquette. */
export class AnnuairePersonnesMemoire implements AnnuairePersonnes {
  readonly #personnes: ReadonlyMap<string, PersonneAffichee>

  constructor(personnes: Readonly<Record<string, PersonneAffichee>>) {
    this.#personnes = new Map(Object.entries(personnes))
  }

  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    return Object.fromEntries(identifiants.flatMap((id) => { const p = this.#personnes.get(id); return p === undefined ? [] : [[id, p] as const] }))
  }
}
