import { readFile, stat } from 'node:fs/promises'
import { ParametragePersonnes } from '@cadre/domaine'
import type { NomsPersonnes, PersonneAffichee } from '@cadre/application'
import { parse } from 'yaml'
import { sousRacine } from './chemins.ts'

const NOM = 'personnes.yaml'
const TAILLE_MAX = 512 * 1024

/**
 * Noms des personnes cités par le jeu de données (`parametrage/personnes.yaml`), pour un serveur sans annuaire : le nom de l'écran et de l'assistant vient du jeu, pas
 * de l'identifiant. Relu quand le fichier change (date de modification). Fichier absent ou invalide : aucun nom (l'appelant retombe sur son repli). Ne rend que le nom
 * et la direction, jamais d'adresse ni de rôle ; le chemin dérive de la racine.
 */
export class NomsPersonnesJeuFichiers implements NomsPersonnes {
  readonly #racine: string
  #cache: { readonly mtime: number; readonly parId: ReadonlyMap<string, PersonneAffichee> } | null = null

  constructor(racine: string) {
    this.#racine = racine
  }

  async #table(): Promise<ReadonlyMap<string, PersonneAffichee>> {
    const chemin = sousRacine(this.#racine, 'parametrage', NOM)
    if (chemin === null) return new Map()
    try {
      const info = await stat(chemin)
      if (info.size > TAILLE_MAX) return new Map()
      if (this.#cache?.mtime === info.mtimeMs) return this.#cache.parId
      const lu = ParametragePersonnes.safeParse(parse(await readFile(chemin, 'utf8'), { schema: 'core' }) ?? {})
      const parId = new Map<string, PersonneAffichee>(lu.success ? lu.data.personnes.map((p) => [p.id, { nom: p.nom, direction: p.direction ?? null }] as const) : [])
      this.#cache = { mtime: info.mtimeMs, parId }
      return parId
    } catch {
      return new Map()
    }
  }

  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    const table = await this.#table()
    return Object.fromEntries(identifiants.flatMap((id) => {
      const p = table.get(id)
      return p === undefined ? [] : [[id, p] as const]
    }))
  }
}
