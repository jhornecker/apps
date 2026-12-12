import { liensEntrants, type CibleDependance, type Initiative, type Lien, type LienEntrant, type LienLot, type LotIniId, type LotInitiative, type Objet, type ObjetId, type TypeObjet } from '@cadre/domaine'
import type { DependanceEntrante, FiltreListe, FiltreLots, Index, ResumeLotInitiative, ResumeObjet } from '../ports/index-objets.ts'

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

  async lots(filtre: FiltreLots = {}): Promise<readonly ResumeLotInitiative[]> {
    const lignes: ResumeLotInitiative[] = []
    for (const o of this.#objets.values()) {
      if (o.type !== 'initiative' || (filtre.initiative !== undefined && o.id !== filtre.initiative)) continue
      for (const l of o.lots) {
        if (filtre.statut === undefined || l.statut === filtre.statut) lignes.push({ id: l.id, parent: o.id, titre: l.titre, statut: l.statut })
      }
    }
    return lignes.sort((a, b) => a.id.localeCompare(b.id, 'fr', { numeric: true }))
  }

  async lireLot(id: LotIniId): Promise<LotInitiative | undefined> {
    for (const o of this.#objets.values()) {
      if (o.type !== 'initiative') continue
      const lot = o.lots.find((l) => l.id === id)
      if (lot !== undefined) return lot
    }
    return undefined
  }

  async liensSortantsLot(id: LotIniId): Promise<readonly LienLot[]> {
    return (await this.lireLot(id))?.liens ?? []
  }

  async dependancesEntrantes(cible: CibleDependance): Promise<readonly DependanceEntrante[]> {
    const entrantes: DependanceEntrante[] = []
    for (const o of this.#objets.values()) {
      if (o.type === 'initiative') entrantes.push(...dependancesVers(o, cible))
    }
    return entrantes.sort((a, b) => a.source.localeCompare(b.source, 'fr', { numeric: true }))
  }
}

/** Dépendances (`depend_de`) d'une initiative et de ses lots qui visent la cible. */
const dependancesVers = (o: Initiative, cible: CibleDependance): DependanceEntrante[] => {
  const entrantes: DependanceEntrante[] = []
  for (const l of o.lots) for (const lien of l.liens) if (lien.type === 'depend_de' && lien.cible === cible) entrantes.push({ source: l.id, initiative: o.id, lien })
  for (const lien of o.liens) if (lien.type === 'depend_de' && lien.cible === cible) entrantes.push({ source: o.id, initiative: o.id, lien })
  return entrantes
}
