import type { ObjetId } from '@cadre/domaine'
import type { StockageDocuments } from '../ports/stockage-documents.ts'

export class StockageDocumentsMemoire implements StockageDocuments {
  readonly #fichiers = new Map<string, Uint8Array>()

  async deposer(id: ObjetId, extension: string, contenu: Uint8Array): Promise<string> {
    const chemin = `documents/${id}/${String(this.#fichiers.size + 1).padStart(4, '0')}${extension}`
    this.#fichiers.set(chemin, contenu)
    return chemin
  }

  async lire(chemin: string): Promise<Uint8Array | undefined> {
    return this.#fichiers.get(chemin)
  }
}
