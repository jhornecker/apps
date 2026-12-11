import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { err, IdUtilisateurPerimetre, noterVisite, ok, VisitesParUtilisateur, type DateIso, type ErreurMetier, type Result, type VisiteUtilisateur } from '@cadre/domaine'
import type { JournalVisites } from '@cadre/application'
import { sousRacine } from './chemins.ts'

const NOM = 'visites.json'
/** Dix mille personnes au plus, deux dates chacune : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 2 * 1024 * 1024
const INVALIDE = { code: 'validation', chemin: '', detail: 'visites_invalide' } as const

/**
 * `parametrage/visites.json` (LLD flash-profil 2.5). Le chemin dérive de la racine, jamais d'une saisie. Relu à chaque lecture. Fichier absent : aucune visite.
 * Fichier illisible ou invalide : erreur (code neutre, jamais le contenu), jamais écrasé. Écriture atomique (temporaire puis `rename`), sérialisée dans le processus.
 */
export class JournalVisitesFichiers implements JournalVisites {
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

  async #lireTout(): Promise<Result<VisitesParUtilisateur, ErreurMetier>> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return err(INVALIDE)
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return ok({})
      return err(INVALIDE)
    }
    let brut: unknown
    try {
      brut = JSON.parse(texte)
    } catch {
      return err(INVALIDE)
    }
    const lu = VisitesParUtilisateur.safeParse(brut)
    return lu.success ? ok(lu.data) : err(INVALIDE)
  }

  async lire(utilisateur: string): Promise<Result<VisiteUtilisateur | null, ErreurMetier>> {
    const tout = await this.#lireTout()
    if (!tout.ok) return tout
    return ok(Object.hasOwn(tout.valeur, utilisateur) ? (tout.valeur[utilisateur] ?? null) : null)
  }

  noter(utilisateur: string, jour: DateIso): Promise<Result<VisiteUtilisateur, ErreurMetier>> {
    if (!IdUtilisateurPerimetre.safeParse(utilisateur).success) return Promise.resolve(err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' }))
    const tache = this.#file.then(async (): Promise<Result<VisiteUtilisateur, ErreurMetier>> => {
      // Lecture et modification dans la file : deux notes concurrentes s'appliquent l'une après l'autre, aucune ne se perd.
      const courant = await this.#lireTout()
      if (!courant.ok) return courant
      const visite = noterVisite(Object.hasOwn(courant.valeur, utilisateur) ? (courant.valeur[utilisateur] ?? null) : null, jour)
      const suivant = VisitesParUtilisateur.safeParse({ ...courant.valeur, [utilisateur]: visite })
      if (!suivant.success) return err({ code: 'validation', chemin: '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const chemin = this.#chemin()
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, `${JSON.stringify(suivant.data, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      return ok(visite)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }
}
