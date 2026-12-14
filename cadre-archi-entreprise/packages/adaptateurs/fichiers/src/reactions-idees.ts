import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { basculerSoutien, CorrespondancePersonnes, err, IdeesPassees, IdUtilisateurPerimetre, ok, ReactionsIdees, type ErreurMetier, type IdeId, type Result } from '@cadre/domaine'
import type { CorrespondancePersonnes as PortCorrespondance, DepotReactionsIdees } from '@cadre/application'
import { sousRacine } from './chemins.ts'

/** Un fichier de réactions reste petit (10 000 personnes, 2 000 idées) : au-delà, il est refusé sans être lu. */
const TAILLE_MAX = 4 * 1024 * 1024
const INVALIDE = { code: 'validation', chemin: '', detail: 'reactions_invalide' } as const

/** Ce que le fichier attend d'un schéma (zod n'est pas une dépendance de l'adaptateur). */
type Schema<T> = { safeParse(brut: unknown): { success: true; data: T } | { success: false; error: { issues: readonly { message: string }[] } } }

/** Un fichier JSON à écriture atomique (temporaire puis `rename`), lecture relue à chaque appel, fichier invalide jamais écrasé. */
export class FichierJson<T> {
  readonly #racine: string
  readonly #dossier: string
  readonly #nom: string
  readonly #schema: Schema<T>
  readonly #vide: T
  readonly #invalide: ErreurMetier

  constructor(racine: string, dossier: string, nom: string, schema: Schema<T>, vide: T, invalide: ErreurMetier = INVALIDE) {
    this.#invalide = invalide
    this.#racine = racine
    this.#dossier = dossier
    this.#nom = nom
    this.#schema = schema
    this.#vide = vide
  }

  #chemin(): string {
    const c = sousRacine(this.#racine, this.#dossier, this.#nom)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }

  async lire(): Promise<Result<T, ErreurMetier>> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return err(this.#invalide)
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return ok(this.#vide)
      return err(this.#invalide)
    }
    let brut: unknown
    try {
      brut = JSON.parse(texte)
    } catch {
      return err(this.#invalide)
    }
    const lu = this.#schema.safeParse(brut)
    return lu.success ? ok(lu.data) : err(this.#invalide)
  }

  async ecrire(valeur: T): Promise<Result<void, ErreurMetier>> {
    const suivant = this.#schema.safeParse(valeur)
    if (!suivant.success) return err({ code: 'validation', chemin: '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    const dossier = sousRacine(this.#racine, this.#dossier)
    if (dossier === null) throw new Error('chemin_refuse')
    await mkdir(dossier, { recursive: true })
    const chemin = this.#chemin()
    const temporaire = `${chemin}.${randomUUID()}.tmp`
    await writeFile(temporaire, `${JSON.stringify(suivant.data, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
    await rename(temporaire, chemin)
    return ok(undefined)
  }
}

/**
 * `ideation/reactions.json` (soutiens, exporté) et `parametrage/idees-passees.json` (« Pas pour moi », privé, exclu de l'export), LLD ideation § 2.4.
 * Les chemins dérivent de la racine, jamais d'une saisie. Lecture et modification des écritures sérialisées dans le processus : deux soutiens simultanés
 * s'appliquent l'un après l'autre.
 */
export class DepotReactionsIdeesFichiers implements DepotReactionsIdees {
  readonly #soutiens: FichierJson<ReactionsIdees>
  readonly #passees: FichierJson<IdeesPassees>
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#soutiens = new FichierJson(racine, 'ideation', 'reactions.json', ReactionsIdees, {})
    this.#passees = new FichierJson(racine, 'parametrage', 'idees-passees.json', IdeesPassees, {})
  }

  #serie<R>(tache: () => Promise<R>): Promise<R> {
    const suite = this.#file.then(tache)
    this.#file = suite.catch(() => undefined)
    return suite
  }

  soutiens(): Promise<Result<ReactionsIdees, ErreurMetier>> {
    return this.#soutiens.lire()
  }

  basculerSoutien(idee: IdeId, personne: string): Promise<Result<{ votes: number; aVote: boolean }, ErreurMetier>> {
    if (!IdUtilisateurPerimetre.safeParse(personne).success) return Promise.resolve(err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' }))
    return this.#serie(async () => {
      const courant = await this.#soutiens.lire()
      if (!courant.ok) return courant
      const suivant = basculerSoutien(Object.hasOwn(courant.valeur, idee) ? (courant.valeur[idee]?.votes ?? []) : [], personne)
      const ecrit = await this.#soutiens.ecrire({ ...courant.valeur, [idee]: { votes: [...suivant.votes] } })
      return ecrit.ok ? ok({ votes: suivant.votes.length, aVote: suivant.aVote }) : ecrit
    })
  }

  ajouterSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<readonly string[], ErreurMetier>> {
    if (personnes.some((p) => !IdUtilisateurPerimetre.safeParse(p).success)) return Promise.resolve(err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' }))
    return this.#serie(async () => {
      const courant = await this.#soutiens.lire()
      if (!courant.ok) return courant
      const actuels = Object.hasOwn(courant.valeur, idee) ? (courant.valeur[idee]?.votes ?? []) : []
      const ajoutes = [...new Set(personnes)].filter((p) => !actuels.includes(p))
      if (ajoutes.length === 0) return ok(ajoutes)
      const ecrit = await this.#soutiens.ecrire({ ...courant.valeur, [idee]: { votes: [...actuels, ...ajoutes] } })
      return ecrit.ok ? ok(ajoutes) : ecrit
    })
  }

  retirerSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<void, ErreurMetier>> {
    return this.#serie(async () => {
      const courant = await this.#soutiens.lire()
      if (!courant.ok) return courant
      if (!Object.hasOwn(courant.valeur, idee)) return ok(undefined)
      const actuels = courant.valeur[idee]?.votes ?? []
      const restants = actuels.filter((v) => !personnes.includes(v))
      if (restants.length === actuels.length) return ok(undefined)
      return this.#soutiens.ecrire({ ...courant.valeur, [idee]: { votes: restants } })
    })
  }

  async passees(personne: string): Promise<Result<readonly IdeId[], ErreurMetier>> {
    const tout = await this.#passees.lire()
    if (!tout.ok) return tout
    return ok(Object.hasOwn(tout.valeur, personne) ? (tout.valeur[personne] ?? []) : [])
  }

  definirPassee(personne: string, idee: IdeId, passee: boolean): Promise<Result<void, ErreurMetier>> {
    if (!IdUtilisateurPerimetre.safeParse(personne).success) return Promise.resolve(err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' }))
    return this.#serie(async () => {
      const courant = await this.#passees.lire()
      if (!courant.ok) return courant
      const liste = new Set(Object.hasOwn(courant.valeur, personne) ? (courant.valeur[personne] ?? []) : [])
      if (passee) liste.add(idee)
      else liste.delete(idee)
      return this.#passees.ecrire({ ...courant.valeur, [personne]: [...liste] })
    })
  }

  retirerIdee(idee: IdeId): Promise<Result<void, ErreurMetier>> {
    return this.#serie(async () => {
      const soutiens = await this.#soutiens.lire()
      const passees = await this.#passees.lire()
      if (!soutiens.ok) return soutiens
      if (!passees.ok) return passees
      if (Object.hasOwn(soutiens.valeur, idee)) {
        const ecrit = await this.#soutiens.ecrire(Object.fromEntries(Object.entries(soutiens.valeur).filter(([cle]) => cle !== idee)))
        if (!ecrit.ok) return ecrit
      }
      const personnes = Object.entries(passees.valeur).filter(([, liste]) => liste.includes(idee))
      if (personnes.length === 0) return ok(undefined)
      return this.#passees.ecrire({ ...passees.valeur, ...Object.fromEntries(personnes.map(([p, liste]) => [p, liste.filter((i) => i !== idee)])) })
    })
  }
}

/**
 * `parametrage/correspondance-personnes.json` (LLD noms-personnes § 2.1) : `sub → oid`, privé, exclu de l'export. Écrit seulement quand la valeur change, dans
 * la même file que les réactions du processus ; un fichier invalide n'est jamais écrasé (`noter` échoue, l'appelant journalise) et se lit vide.
 */
export class CorrespondancePersonnesFichiers implements PortCorrespondance {
  readonly #fichier: FichierJson<CorrespondancePersonnes>
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#fichier = new FichierJson(racine, 'parametrage', 'correspondance-personnes.json', CorrespondancePersonnes, {})
  }

  noter(id: string, idAnnuaire: string): Promise<void> {
    const suite = this.#file.then(async () => {
      const courant = await this.#fichier.lire()
      if (!courant.ok) throw new Error('correspondance_invalide')
      if (Object.hasOwn(courant.valeur, id) && courant.valeur[id] === idAnnuaire) return
      const ecrit = await this.#fichier.ecrire({ ...courant.valeur, [id]: idAnnuaire })
      if (!ecrit.ok) throw new Error('correspondance_refusee')
    })
    this.#file = suite.catch(() => undefined)
    return suite
  }

  async idsAnnuaire(ids: readonly string[]): Promise<Readonly<Record<string, string>>> {
    const lu = await this.#fichier.lire()
    if (!lu.ok) return {}
    const table = lu.valeur
    return Object.fromEntries(ids.flatMap((id) => { const a = Object.hasOwn(table, id) ? table[id] : undefined; return a === undefined ? [] : [[id, a] as const] }))
  }
}
