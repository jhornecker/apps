import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { LotEcriture, LotEcritureId, type Instant } from '@cadre/domaine'
import type { DepotLots } from '@cadre/application'

const absentOuErreur = (e: unknown): undefined => {
  if ((e as { code?: string }).code === 'ENOENT') return undefined
  throw e
}

const FICHIER = /^(LOT-\d{1,6})\.json$/

/** Lot lisible et valide d'un fichier ; `undefined` si le fichier manque ou n'est pas du JSON. */
const lireLotPourPurge = async (chemin: string): Promise<ReturnType<typeof LotEcriture.safeParse> | undefined> => {
  const texte = await readFile(chemin, 'utf8').catch(() => undefined)
  try { return texte === undefined ? undefined : LotEcriture.safeParse(JSON.parse(texte)) } catch { return undefined }
}

/**
 * Lots d'écriture : **hors du référentiel** (jamais indexés avec les objets, jamais dans l'export) et **par utilisateur** :
 * `<racine>/<empreinte(utilisateur)>/LOT-n.json`. Chaque lecture revalide par zod et vérifie le propriétaire ; écriture atomique, mode 0600.
 * Un seul processus écrit (le processus API) : le numéro suivant se tire d'un compteur en mémoire amorcé par la plus grande valeur trouvée.
 */
export class DepotLotsFichiers implements DepotLots {
  readonly #racine: string
  #suivant: Promise<number> | undefined

  constructor(racine: string) {
    this.#racine = resolve(racine)
  }

  #dossier(proprietaire: string): string {
    return join(this.#racine, createHash('sha256').update(proprietaire).digest('hex').slice(0, 32))
  }

  async #maximum(): Promise<number> {
    let max = 0
    for (const d of (await readdir(this.#racine).catch(absentOuErreur)) ?? []) {
      for (const nom of (await readdir(join(this.#racine, d)).catch(() => [] as string[]))) {
        const n = Number(FICHIER.exec(nom)?.[1]?.slice(4))
        if (n > max) max = n
      }
    }
    return max
  }

  async prochainId(): Promise<LotEcritureId> {
    // Chaînage : deux appels concurrents reçoivent deux numéros différents.
    const p = (this.#suivant ?? this.#maximum()).then((n) => n + 1)
    this.#suivant = p
    return LotEcritureId.parse(`LOT-${String(await p)}`)
  }

  async lire(proprietaire: string, id: string): Promise<LotEcriture | undefined> {
    if (!LotEcritureId.safeParse(id).success) return undefined
    const texte = await readFile(join(this.#dossier(proprietaire), `${id}.json`), 'utf8').catch(absentOuErreur)
    if (texte === undefined) return undefined
    try {
      const lu = LotEcriture.safeParse(JSON.parse(texte))
      return lu.success && lu.data.proprietaire === proprietaire && lu.data.id === id ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async ecrire(lot: LotEcriture): Promise<void> {
    const valide = LotEcriture.parse(lot)
    const dossier = this.#dossier(valide.proprietaire)
    await mkdir(dossier, { recursive: true, mode: 0o700 })
    const temporaire = join(dossier, `.${randomUUID()}.tmp`)
    await writeFile(temporaire, JSON.stringify(valide), { flag: 'wx', mode: 0o600 })
    await rename(temporaire, join(dossier, `${valide.id}.json`))
  }

  async lister(proprietaire: string): Promise<readonly LotEcriture[]> {
    const sortie: LotEcriture[] = []
    for (const nom of (await readdir(this.#dossier(proprietaire)).catch(absentOuErreur)) ?? []) {
      const id = FICHIER.exec(nom)?.[1]
      const l = id === undefined ? undefined : await this.lire(proprietaire, id)
      if (l !== undefined) sortie.push(l)
    }
    return sortie
  }

  /** Conservation (90 jours) : supprime les lots dont la dernière modification est antérieure à `avant` ; rend leur nombre. */
  async purger(avant: Instant): Promise<number> {
    let n = 0
    for (const d of (await readdir(this.#racine).catch(absentOuErreur)) ?? []) {
      for (const nom of (await readdir(join(this.#racine, d)).catch(() => [] as string[]))) {
        if (!FICHIER.test(nom)) continue
        const lu = await lireLotPourPurge(join(this.#racine, d, nom))
        if (lu?.success === true && lu.data.modifieLe < avant) { await rm(join(this.#racine, d, nom), { force: true }); n++ }
      }
    }
    return n
  }
}
