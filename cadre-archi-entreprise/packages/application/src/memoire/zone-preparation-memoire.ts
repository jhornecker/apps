import type { LotId, LotImport } from '@cadre/domaine'
import type { ZonePreparation } from '../ports/import.ts'

const copie = (lot: LotImport): LotImport => JSON.parse(JSON.stringify(lot)) as LotImport

export class ZonePreparationMemoire implements ZonePreparation {
  readonly #lots = new Map<string, LotImport>()

  async lire(id: LotId): Promise<LotImport | undefined> {
    const lot = this.#lots.get(id)
    return lot === undefined ? undefined : copie(lot)
  }

  async lister(): Promise<readonly LotImport[]> {
    return [...this.#lots.values()].map((l) => copie(l))
  }

  async identifiants(): Promise<readonly string[]> {
    return [...this.#lots.keys()]
  }

  async creer(lot: LotImport): Promise<void> {
    if (this.#lots.has(lot.id)) throw new Error('lot_existant')
    this.#lots.set(lot.id, copie(lot))
  }

  async ecrire(lot: LotImport): Promise<void> {
    this.#lots.set(lot.id, copie(lot))
  }
}
