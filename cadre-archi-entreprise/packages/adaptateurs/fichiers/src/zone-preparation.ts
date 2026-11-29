import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LotImport, LotId, type LotImport as Lot } from '@cadre/domaine'
import type { ZonePreparation } from '@cadre/application'

const FICHIER = /^(IMP-\d{4}-\d{3,})\.json$/

/**
 * Zone de préparation : un fichier JSON par lot, dans un dossier à part (jamais dans le référentiel : ni indexé, ni
 * historisé, ni vu par l'observateur). Le nom vient d'un ID validé par son motif ; l'écriture est atomique.
 */
export class ZonePreparationFichiers implements ZonePreparation {
  readonly #dossier: string

  constructor(dossier: string) {
    this.#dossier = dossier
  }

  async lire(id: LotId): Promise<Lot | undefined> {
    if (!LotId.safeParse(id).success) return undefined
    const texte = await readFile(join(this.#dossier, `${id}.json`), 'utf8').catch(() => undefined)
    if (texte === undefined) return undefined
    try {
      const lu = LotImport.safeParse(JSON.parse(texte))
      return lu.success ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async lister(): Promise<readonly Lot[]> {
    const noms = await readdir(this.#dossier).catch(() => [] as string[])
    const lots: Lot[] = []
    for (const nom of noms) {
      const id = FICHIER.exec(nom)?.[1]
      const lot = id === undefined ? undefined : await this.lire(id as LotId)
      if (lot !== undefined) lots.push(lot)
    }
    return lots
  }

  async ecrire(lot: Lot): Promise<void> {
    const valide = LotImport.parse(lot)
    await mkdir(this.#dossier, { recursive: true })
    const temporaire = join(this.#dossier, `.${randomUUID()}.tmp`)
    await writeFile(temporaire, JSON.stringify(valide), { flag: 'wx' })
    await rename(temporaire, join(this.#dossier, `${valide.id}.json`))
  }
}
