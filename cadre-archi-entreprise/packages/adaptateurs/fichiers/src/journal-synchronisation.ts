import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { FichierJournauxSynchronisation, MAX_JOURNAUX_SYNCHRONISATION, type JournalSynchronisation } from '@cadre/domaine'
import type { JournalSynchronisationPort, LectureJournalSynchronisation } from '@cadre/application'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'synchronisation-technologies.yaml'
/** 20 passages de 500 changements au plus : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 4 * 1024 * 1024

type Lu = { readonly journaux: JournalSynchronisation[]; readonly valide: boolean }

/**
 * `parametrage/synchronisation-technologies.yaml` (UX-E10-F05, RG-EOL-06 ; LLD N5-6) : les 20 derniers passages, plus récent en tête.
 * Le chemin dérive de la racine, jamais d'une saisie. Fichier absent : aucun journal. Fichier invalide ou illisible : `journal_invalide`,
 * jamais d'exception, et il n'est jamais écrasé (le passage reste rendu par la commande ; le planificateur le signale). Écriture atomique (temporaire puis `rename`), sérialisée.
 */
export class JournalSynchronisationFichiers implements JournalSynchronisationPort {
  readonly #racine: string
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#racine = racine
  }

  #chemin(): string {
    const c = sousRacine(this.#racine, 'parametrage', NOM)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }

  async #lire(): Promise<Lu> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return { journaux: [], valide: false }
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      return { journaux: [], valide: (e as NodeJS.ErrnoException).code === 'ENOENT' }
    }
    try {
      const brut: unknown = parse(texte, { schema: 'core' })
      const lu = FichierJournauxSynchronisation.safeParse(brut === null || brut === undefined ? {} : versCamelCase(brut))
      return lu.success ? { journaux: lu.data.journaux, valide: true } : { journaux: [], valide: false }
    } catch {
      return { journaux: [], valide: false }
    }
  }

  async lire(): Promise<LectureJournalSynchronisation> {
    await this.#file
    const lu = await this.#lire()
    return lu.valide ? { dernier: lu.journaux[0] ?? null, erreur: null } : { dernier: null, erreur: 'journal_invalide' }
  }

  ajouter(journal: JournalSynchronisation): Promise<void> {
    const tache = this.#file.then(async () => {
      const courant = await this.#lire()
      if (!courant.valide) return
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const contenu = FichierJournauxSynchronisation.parse({ journaux: [journal, ...courant.journaux].slice(0, MAX_JOURNAUX_SYNCHRONISATION) })
      const chemin = this.#chemin()
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, stringify(versSnakeCase(contenu), { schema: 'core', lineWidth: 0 }), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }
}
