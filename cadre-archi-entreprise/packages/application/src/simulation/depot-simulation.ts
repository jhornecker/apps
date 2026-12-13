import { ok, type Objet, type ObjetId, type NoteModification, type Result, type TypeObjet } from '@cadre/domaine'
import type { DepotObjets, ErreurStockage, Version } from '../ports/depot-objets.ts'
import type { Index } from '../ports/index-objets.ts'

/**
 * Dépôt de **simulation** (UX-E18-F08, étape C2-a de la LLD « catalogue d'API et de tools ») : les lectures passent au vrai dépôt, les écritures
 * restent **en mémoire** et se rendent comme différences. Une commande qui n'écrit que dans le dépôt d'objets peut ainsi être jouée « à blanc »
 * par le même code que la vraie, avec les mêmes contrôles de droits et de règles, pour montrer à l'utilisateur ce qu'elle ferait.
 */
export class DepotSimulation implements DepotObjets {
  readonly #base: DepotObjets
  readonly #ecrits = new Map<string, Objet>()
  readonly #supprimes = new Set<string>()
  constructor(base: DepotObjets) {
    this.#base = base
  }

  async lire(id: ObjetId): Promise<Result<Objet, ErreurStockage>> {
    if (this.#supprimes.has(id)) return { ok: false, erreur: { code: 'objet_introuvable', id } }
    const ecrit = this.#ecrits.get(id)
    return ecrit === undefined ? this.#base.lire(id) : ok(ecrit)
  }

  async lister(type: TypeObjet): Promise<readonly Objet[]> {
    const base = (await this.#base.lister(type)).filter((o) => !this.#supprimes.has(o.id) && !this.#ecrits.has(o.id))
    const nouveaux = [...this.#ecrits.values()].filter((o) => o.type === type && !this.#supprimes.has(o.id))
    return [...base, ...nouveaux]
  }

  async ecrire(objet: Objet, _auteur: string, _note?: NoteModification): Promise<Result<Objet, ErreurStockage>> {
    this.#supprimes.delete(objet.id)
    this.#ecrits.set(objet.id, objet)
    return ok(objet)
  }

  async supprimer(id: ObjetId): Promise<Result<void, ErreurStockage>> {
    this.#ecrits.delete(id)
    this.#supprimes.add(id)
    return ok(undefined)
  }

  async enregistrerModificationExterne(): Promise<boolean> {
    return false
  }
  versions(id: ObjetId): Promise<readonly Version[]> {
    return this.#base.versions(id)
  }
  lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> {
    return this.#base.lireVersion(id, ref)
  }

  /** Différences produites : avant (null à la création), après (null à la suppression), champs de premier niveau qui changent. */
  async differences(): Promise<readonly DifferenceObjet[]> {
    const sorties: DifferenceObjet[] = []
    for (const [id, apres] of this.#ecrits) {
      const lu = await this.#base.lire(id as ObjetId)
      const avant = lu.ok ? lu.valeur : null
      sorties.push({ id, type: apres.type, avant, apres, champs: champsChanges(avant, apres) })
    }
    for (const id of this.#supprimes) {
      const lu = await this.#base.lire(id as ObjetId)
      if (lu.ok) sorties.push({ id, type: lu.valeur.type, avant: lu.valeur, apres: null, champs: [] })
    }
    return sorties
  }
}

export type DifferenceObjet = { readonly id: string; readonly type: string; readonly avant: Objet | null; readonly apres: Objet | null; readonly champs: readonly string[] }

const champsChanges = (avant: Objet | null, apres: Objet): readonly string[] => {
  if (avant === null) return []
  const a = avant as Record<string, unknown>
  const b = apres as Record<string, unknown>
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort()
}

const ECRITURES_INDEX: ReadonlySet<string | symbol> = new Set(['indexer', 'retirer', 'reconstruire'])

/** Index de simulation : les lectures vont au vrai index, les écritures (`indexer`, `retirer`, `reconstruire`) sont sans effet. */
export const indexDeSimulation = (base: Index): Index =>
  new Proxy(base, {
    get: (cible, nom) => {
      const v = Reflect.get(cible, nom, cible) as unknown
      if (ECRITURES_INDEX.has(nom)) return async () => undefined
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(cible) : v
    },
  })
