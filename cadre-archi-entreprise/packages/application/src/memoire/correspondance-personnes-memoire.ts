import type { CorrespondancePersonnes } from '../ports/correspondance-personnes.ts'

/** Correspondance en mémoire, pour les tests et la maquette. `ecritures` compte les écritures réelles (une par changement). */
export class CorrespondancePersonnesMemoire implements CorrespondancePersonnes {
  readonly #table = new Map<string, string>()
  ecritures = 0

  async noter(id: string, idAnnuaire: string): Promise<void> {
    if (this.#table.get(id) === idAnnuaire) return
    this.#table.set(id, idAnnuaire)
    this.ecritures += 1
  }

  async idsAnnuaire(ids: readonly string[]): Promise<Readonly<Record<string, string>>> {
    return Object.fromEntries(ids.flatMap((id) => { const a = this.#table.get(id); return a === undefined ? [] : [[id, a] as const] }))
  }
}
