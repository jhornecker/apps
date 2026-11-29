import { liensEntrants, type Lien, type LienEntrant, type Objet, type ObjetId, type TypeObjet } from '@cadre/domaine'
import type { FiltreListe, Index, ResumeObjet } from '../ports/index-objets.ts'

const resume = (o: Objet): ResumeObjet => ({ id: o.id, type: o.type, titre: o.titre, statut: o.statut })

export class IndexMemoire implements Index {
  readonly #objets = new Map<string, Objet>()

  async indexer(objet: Objet): Promise<void> {
    this.#objets.set(objet.id, objet)
  }

  async retirer(id: ObjetId): Promise<void> {
    this.#objets.delete(id)
  }

  async reconstruire(objets: Iterable<Objet>): Promise<void> {
    this.#objets.clear()
    for (const o of objets) this.#objets.set(o.id, o)
  }

  async lire(id: ObjetId): Promise<Objet | undefined> {
    return this.#objets.get(id)
  }

  async liensSortants(id: ObjetId): Promise<readonly Lien[]> {
    return this.#objets.get(id)?.liens ?? []
  }

  async liensEntrants(id: ObjetId): Promise<readonly LienEntrant[]> {
    return liensEntrants(this.#objets.values(), id)
  }

  async lister(type: TypeObjet, filtre: FiltreListe = {}): Promise<readonly ResumeObjet[]> {
    return [...this.#objets.values()]
      .filter((o) => o.type === type && (filtre.statut === undefined || o.statut === filtre.statut))
      .map(resume)
  }

  async rechercher(texte: string): Promise<readonly ResumeObjet[]> {
    const mots = texte.toLowerCase().split(/\s+/).filter(Boolean)
    if (mots.length === 0) return []
    return [...this.#objets.values()]
      .filter((o) => {
        const base = `${o.id} ${o.titre} ${o.corps}`.toLowerCase()
        return mots.every((m) => base.includes(m))
      })
      .map(resume)
  }
}
