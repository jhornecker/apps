import { err, ok, type Result } from '@cadre/domaine'
import { ID_DOCUMENT_FIGE, type DepotDocumentsFiges, type ErreurFige } from '../ports/depot-documents-figes.ts'

/** Copie profonde : les documents sont des données JSON (tableaux et valeurs simples). */
const copie = <T>(d: T): T => JSON.parse(JSON.stringify(d)) as T

/** Dépôt de documents figés en mémoire (tests) : copie à l'écriture et à la lecture, jamais d'écrasement. */
export class DepotDocumentsFigesMemoire<T extends { readonly id: string }> implements DepotDocumentsFiges<T> {
  readonly #documents = new Map<string, T>()

  async lister(): Promise<readonly T[]> {
    return [...this.#documents.values()].toSorted((a, b) => {
      if (a.id < b.id) return -1
      if (a.id > b.id) return 1
      return 0
    }).map((d) => copie(d))
  }

  async lire(id: string): Promise<T | undefined> {
    if (!ID_DOCUMENT_FIGE.test(id)) return undefined
    const d = this.#documents.get(id)
    return d === undefined ? undefined : copie(d)
  }

  async ajouter(document: T): Promise<Result<T, ErreurFige>> {
    if (!ID_DOCUMENT_FIGE.test(document.id)) return err({ code: 'chemin_hors_racine', id: document.id })
    if (this.#documents.has(document.id)) return err({ code: 'objet_deja_existant', id: document.id })
    this.#documents.set(document.id, copie(document))
    return ok(copie(document))
  }
}
