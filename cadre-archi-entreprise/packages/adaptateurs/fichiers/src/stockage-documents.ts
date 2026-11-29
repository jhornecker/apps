import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { ObjetId as SchemaObjetId, type ObjetId } from '@cadre/domaine'
import type { StockageDocuments } from '@cadre/application'
import { sousRacine } from './chemins.ts'

const EXTENSION = /^\.[a-z0-9]{1,5}$/
const CHEMIN = /^documents\/([A-Za-z0-9-]+)\/[0-9a-f-]{36}(\.[a-z0-9]{1,5})$/

/**
 * Pièces jointes sous `<racine>/documents/<ID>/`. Le nom est un UUID régénéré : rien de ce que saisit l'utilisateur
 * n'entre dans un chemin disque. Les liens symboliques ne sont jamais suivis.
 */
export class StockageDocumentsFichiers implements StockageDocuments {
  readonly #racine: string

  constructor(racine: string) {
    this.#racine = racine
  }

  async deposer(id: ObjetId, extension: string, contenu: Uint8Array): Promise<string> {
    const dossier = SchemaObjetId.safeParse(id).success ? sousRacine(this.#racine, 'documents', id) : null
    if (dossier === null || !EXTENSION.test(extension)) throw new Error('document_refuse')
    await mkdir(dossier, { recursive: true })
    const nom = `${randomUUID()}${extension}`
    await writeFile(`${dossier}/${nom}`, contenu, { flag: 'wx' })
    return `documents/${id}/${nom}`
  }

  async supprimer(chemin: string): Promise<void> {
    const complet = CHEMIN.test(chemin) ? sousRacine(this.#racine, ...chemin.split('/')) : null
    const info = complet === null ? undefined : await lstat(complet).catch(() => undefined)
    if (complet !== null && info?.isFile() === true) await rm(complet, { force: true })
  }

  async lire(chemin: string): Promise<Uint8Array | undefined> {
    const m = CHEMIN.exec(chemin)
    if (m === null || !SchemaObjetId.safeParse(m[1]).success) return undefined
    const complet = sousRacine(this.#racine, ...chemin.split('/'))
    if (complet === null) return undefined
    const info = await lstat(complet).catch(() => undefined)
    return info?.isFile() === true ? new Uint8Array(await readFile(complet)) : undefined
  }
}
