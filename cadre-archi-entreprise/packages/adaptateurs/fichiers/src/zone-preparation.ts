import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LotImport, LotId, type LotImport as Lot } from '@cadre/domaine'
import type { ZonePreparation } from '@cadre/application'

const FICHIER = /^(IMP-\d{4}-\d{3,})\.json$/

/** Un fichier ou un dossier absent n'est pas une panne ; toute autre erreur (droits, descripteurs) remonte. */
const absentOuErreur = (e: unknown): undefined => {
  if ((e as { code?: string }).code === 'ENOENT') return undefined
  throw e
}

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
    const texte = await readFile(join(this.#dossier, `${id}.json`), 'utf8').catch(absentOuErreur)
    if (texte === undefined) return undefined
    try {
      const lu = LotImport.safeParse(JSON.parse(texte))
      return lu.success ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async lister(): Promise<readonly Lot[]> {
    const lots: Lot[] = []
    for (const nom of await this.#noms()) {
      const id = FICHIER.exec(nom)?.[1]
      const lot = id === undefined ? undefined : await this.lire(id as LotId)
      if (lot !== undefined) lots.push(lot)
    }
    return lots
  }

  /** Noms de fichiers de lots ; seul un dossier encore absent donne une liste vide, toute autre panne remonte. */
  async #noms(): Promise<string[]> {
    return (await readdir(this.#dossier).catch(absentOuErreur)) ?? []
  }

  async identifiants(): Promise<readonly string[]> {
    return (await this.#noms()).flatMap((nom) => FICHIER.exec(nom)?.[1] ?? [])
  }

  async creer(lot: Lot): Promise<void> {
    const valide = LotImport.parse(lot)
    await mkdir(this.#dossier, { recursive: true })
    // `wx` : l'écriture échoue plutôt que d'écraser un lot existant, même illisible.
    await writeFile(join(this.#dossier, `${valide.id}.json`), JSON.stringify(valide), { flag: 'wx' })
  }

  async ecrire(lot: Lot): Promise<void> {
    const valide = LotImport.parse(lot)
    await mkdir(this.#dossier, { recursive: true })
    const temporaire = join(this.#dossier, `.${randomUUID()}.tmp`)
    await writeFile(temporaire, JSON.stringify(valide), { flag: 'wx' })
    await rename(temporaire, join(this.#dossier, `${valide.id}.json`))
  }
}
