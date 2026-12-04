import { err, ok, type NoteModification, type Objet, type ObjetId, type Result, type TypeObjet } from '@cadre/domaine'
import type { DepotObjets, ErreurStockage, Version } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'

type Entree = { version: Version; objet: Objet }

export class DepotObjetsMemoire implements DepotObjets {
  readonly #courants = new Map<string, Objet>()
  readonly #historique = new Map<string, Entree[]>()
  readonly #horloge: Horloge

  constructor(horloge: Horloge) {
    this.#horloge = horloge
  }

  async lire(id: ObjetId): Promise<Result<Objet, ErreurStockage>> {
    const o = this.#courants.get(id)
    return o ? ok(o) : err({ code: 'objet_introuvable', id })
  }

  async lister(type: TypeObjet): Promise<readonly Objet[]> {
    return [...this.#courants.values()].filter((o) => o.type === type)
  }

  async ecrire(objet: Objet, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurStockage>> {
    this.#archiver(objet.id, auteur, note ?? null)
    this.#courants.set(objet.id, objet)
    return ok(objet)
  }

  async supprimer(id: ObjetId, auteur: string): Promise<Result<void, ErreurStockage>> {
    if (!this.#courants.has(id)) return err({ code: 'objet_introuvable', id })
    this.#archiver(id, auteur, null)
    this.#courants.delete(id)
    return ok(undefined)
  }

  async enregistrerModificationExterne(): Promise<boolean> {
    return false
  }

  async versions(id: ObjetId): Promise<readonly Version[]> {
    return (this.#historique.get(id) ?? []).map((e) => e.version)
  }

  async lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> {
    const e = (this.#historique.get(id) ?? []).find((x) => x.version.ref === ref)
    return e ? ok(e.objet) : err({ code: 'version_introuvable', id, ref })
  }

  #archiver(id: ObjetId, auteur: string, note: NoteModification | null): void {
    const courant = this.#courants.get(id)
    if (!courant) return
    const liste = this.#historique.get(id) ?? []
    const date = this.#horloge.maintenant()
    const ref = `${date}-${auteur}-${liste.length + 1}`
    liste.push({ version: { id, ref, date, auteur, horsApplication: false, note }, objet: courant })
    this.#historique.set(id, liste)
  }
}
