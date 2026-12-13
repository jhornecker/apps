import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { Conversation, ConvId, FichierId, type FichierId as Fichier, type Instant } from '@cadre/domaine'
import type { Aleatoire, DepotConversations } from '@cadre/application'

/** Un fichier ou un dossier absent n'est pas une panne ; toute autre erreur (droits, disque) remonte. */
const absentOuErreur = (e: unknown): undefined => {
  if ((e as { code?: string }).code === 'ENOENT') return undefined
  throw e
}

/**
 * Lecture tolérante (suppression des dérogations) : dans une proposition de création de décision d'une conversation d'avant, une entrée
 * `regles[]` d'action `deroge` est retirée avant validation. La proposition reste un brouillon, revérifié à la confirmation.
 */
const sansReglesDerogees = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(sansReglesDerogees)
  if (valeur === null || typeof valeur !== 'object') return valeur
  return Object.fromEntries(
    Object.entries(valeur).map(([cle, v]) => [
      cle,
      cle === 'regles' && Array.isArray(v)
        ? v.filter((r: unknown) => !(r !== null && typeof r === 'object' && (r as Record<string, unknown>)['action'] === 'deroge')).map(sansReglesDerogees)
        : sansReglesDerogees(v),
    ]),
  )
}

const FICHIER_CONVERSATION = /^(CNV-[0-9a-f]{12})\.json$/

/**
 * Conversations de l'assistant : **hors du référentiel** (jamais indexées avec les objets, jamais vues par l'observateur) et
 * **par utilisateur** : `<racine>/<empreinte(utilisateur)>/<CNV-…>.json`. Le nom du dossier est une empreinte (jamais un
 * identifiant libre) ; l'ID de conversation est validé par son motif avant tout chemin ; chaque lecture revalide par zod et vérifie
 * le propriétaire. Écriture atomique (fichier temporaire + `rename`), mode 0600.
 */
export class DepotConversationsFichiers implements DepotConversations {
  readonly #racine: string

  constructor(racine: string) {
    this.#racine = resolve(racine)
  }

  #dossier(proprietaire: string): string {
    return join(this.#racine, createHash('sha256').update(proprietaire).digest('hex').slice(0, 32))
  }

  /** Chemin d'une conversation, vérifié comme restant sous la racine ; `undefined` si l'ID n'est pas un ID. */
  #chemin(proprietaire: string, id: string, suffixe = '.json'): string | undefined {
    if (!ConvId.safeParse(id).success) return undefined
    const chemin = resolve(this.#dossier(proprietaire), `${id}${suffixe}`)
    return relative(this.#racine, chemin).split(sep).includes('..') ? undefined : chemin
  }

  async creer(proprietaire: string, maintenant: Instant): Promise<Conversation> {
    await mkdir(this.#dossier(proprietaire), { recursive: true, mode: 0o700 })
    // Douze hexadécimaux tirés au hasard ; `wx` refuse l'écrasement : en cas (improbable) de collision on retire.
    for (;;) {
      const id = `CNV-${randomBytes(6).toString('hex')}`
      const chemin = this.#chemin(proprietaire, id)
      if (chemin === undefined) continue
      const c = Conversation.parse({ id, proprietaire, titre: '', creeLe: maintenant, modifieLe: maintenant, enCours: null, messages: [], fichiers: [] })
      try {
        await writeFile(chemin, JSON.stringify(c), { flag: 'wx', mode: 0o600 })
        return c
      } catch (e) {
        if ((e as { code?: string }).code !== 'EEXIST') throw e
      }
    }
  }

  async lire(proprietaire: string, id: string): Promise<Conversation | undefined> {
    const chemin = this.#chemin(proprietaire, id)
    if (chemin === undefined) return undefined
    const texte = await readFile(chemin, 'utf8').catch(absentOuErreur)
    if (texte === undefined) return undefined
    try {
      const lu = Conversation.safeParse(sansReglesDerogees(JSON.parse(texte)))
      // Un fichier posé dans le dossier d'un autre ne lui appartient pas : le propriétaire écrit dans le fichier doit être le bon.
      return lu.success && lu.data.proprietaire === proprietaire && lu.data.id === id ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async ecrire(conversation: Conversation): Promise<void> {
    const valide = Conversation.parse(conversation)
    const chemin = this.#chemin(valide.proprietaire, valide.id)
    if (chemin === undefined) throw new Error('conversation_id_invalide')
    await mkdir(this.#dossier(valide.proprietaire), { recursive: true, mode: 0o700 })
    const temporaire = join(this.#dossier(valide.proprietaire), `.${randomUUID()}.tmp`)
    await writeFile(temporaire, JSON.stringify(valide), { flag: 'wx', mode: 0o600 })
    await rename(temporaire, chemin)
  }

  async lister(proprietaire: string): Promise<readonly Conversation[]> {
    const noms = (await readdir(this.#dossier(proprietaire)).catch(absentOuErreur)) ?? []
    const sortie: Conversation[] = []
    for (const nom of noms) {
      const id = FICHIER_CONVERSATION.exec(nom)?.[1]
      const c = id === undefined ? undefined : await this.lire(proprietaire, id)
      if (c !== undefined) sortie.push(c)
    }
    return sortie
  }

  async supprimer(proprietaire: string, id: string): Promise<boolean> {
    const chemin = this.#chemin(proprietaire, id)
    const fichiers = this.#chemin(proprietaire, id, '.fichiers')
    if (chemin === undefined || fichiers === undefined) return false
    const existait = (await stat(chemin).catch(absentOuErreur)) !== undefined
    await rm(chemin, { force: true })
    await rm(fichiers, { recursive: true, force: true })
    return existait
  }

  async purger(avant: Instant): Promise<number> {
    let n = 0
    for (const dossier of (await readdir(this.#racine).catch(absentOuErreur)) ?? []) {
      if (!/^[0-9a-f]{32}$/.test(dossier)) continue
      for (const nom of (await readdir(join(this.#racine, dossier)).catch(absentOuErreur)) ?? []) {
        const id = FICHIER_CONVERSATION.exec(nom)?.[1]
        if (id === undefined) continue
        const chemin = join(this.#racine, dossier, nom)
        const texte = await readFile(chemin, 'utf8').catch(absentOuErreur)
        let modifieLe: string | undefined
        try {
          modifieLe = (JSON.parse(texte ?? 'null') as { modifieLe?: string } | null)?.modifieLe
        } catch {
          modifieLe = undefined
        }
        // Un fichier illisible est purgé lui aussi, d'après sa date de modification disque.
        const date = modifieLe ?? (await stat(chemin).catch(absentOuErreur))?.mtime.toISOString()
        if (date !== undefined && date < avant) {
          await rm(chemin, { force: true })
          await rm(join(this.#racine, dossier, `${id}.fichiers`), { recursive: true, force: true })
          n += 1
        }
      }
    }
    return n
  }

  async ecrireFichier(proprietaire: string, id: string, fichier: Fichier, octets: Uint8Array): Promise<void> {
    const dossier = this.#chemin(proprietaire, id, '.fichiers')
    if (dossier === undefined || !FichierId.safeParse(fichier).success) throw new Error('fichier_chat_invalide')
    await mkdir(dossier, { recursive: true, mode: 0o700 })
    const temporaire = join(dossier, `.${randomUUID()}.tmp`)
    await writeFile(temporaire, octets, { flag: 'wx', mode: 0o600 })
    await rename(temporaire, join(dossier, `${fichier}.bin`))
  }

  async supprimerFichier(proprietaire: string, id: string, fichier: Fichier): Promise<void> {
    const dossier = this.#chemin(proprietaire, id, '.fichiers')
    if (dossier === undefined || !FichierId.safeParse(fichier).success) return
    if ((await this.lire(proprietaire, id)) === undefined) return
    await rm(join(dossier, `${fichier}.bin`), { force: true })
  }

  async lireFichier(proprietaire: string, id: string, fichier: Fichier): Promise<Uint8Array | undefined> {
    const dossier = this.#chemin(proprietaire, id, '.fichiers')
    if (dossier === undefined || !FichierId.safeParse(fichier).success) return undefined
    // La conversation doit être celle de ce propriétaire : un fichier ne se lit pas sans elle.
    if ((await this.lire(proprietaire, id)) === undefined) return undefined
    const contenu = await readFile(join(dossier, `${fichier}.bin`)).catch(absentOuErreur)
    return contenu === undefined ? undefined : new Uint8Array(contenu)
  }
}

/** Aléa du système : `crypto.randomBytes`. */
export class AleatoireSysteme implements Aleatoire {
  jeton(octets: number): string {
    return randomBytes(octets).toString('hex')
  }
}
