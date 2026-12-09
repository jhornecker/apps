import { randomBytes } from 'node:crypto'
import { lstat, mkdir, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { err, NoteModification as SchemaNote, ok, ObjetId as SchemaObjetId, TYPES_OBJET, type NoteModification, type Objet, type ObjetId, type Result, type TypeObjet } from '@cadre/domaine'
import type { DepotObjets, ErreurStockage, Horloge, Version } from '@cadre/application'
import { cheminCorbeille, cheminHistorique, cheminObjet, DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { analyser, serialiser } from './format.ts'

export type Anomalie = { readonly fichier: string; readonly id: string; readonly detail: string }

/** Opérations disque remplaçables en test (simulation de panne). */
export type OperationsDisque = { rename: typeof rename }

const SUFFIXE_NOTE = '.note.yaml'
/** Une note est courte (action, motif de 500 caractères au plus, snapshot) : au-delà, le compagnon n'est pas lu. */
const TAILLE_NOTE_MAX = 16 * 1024
const SUFFIXE_HORS_APPLICATION = '-hors-application'
const COURANTE = '_courante'
const INCONNU = 'inconnu'
const NOM_VERSION = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z)-(.+?)(?:~(\d+))?(-hors-application)?$/

const assainir = (auteur: string): string => auteur.replaceAll(/[^A-Za-z0-9._-]/g, '_') || '_'
const existe = async (chemin: string): Promise<boolean> => lstat(chemin).then(() => true, () => false)
/** Fichier ordinaire : un lien symbolique n'en est pas un (il n'est jamais suivi ni copié). */
const estFichier = async (chemin: string): Promise<boolean> => lstat(chemin).then((i) => i.isFile(), () => false)

/** `nom` de la source est omis du compagnon quand il est nul : il se relit `null` (le schéma du domaine l'exige). */
const avecNomDeSource = (brut: unknown): unknown => {
  if (typeof brut !== 'object' || brut === null || !('source' in brut)) return brut
  const source = brut.source
  return typeof source === 'object' && source !== null && !('nom' in source) ? { ...brut, source: { ...source, nom: null } } : brut
}

export class DepotFichiers implements DepotObjets {
  /** Verrou par ID : écritures de l'outil et prise en compte des modifications externes ne s'entremêlent jamais. */
  readonly #verrous = new Map<string, Promise<unknown>>()
  readonly #racine: string
  readonly #horloge: Horloge
  readonly #disque: OperationsDisque

  constructor(racine: string, horloge: Horloge, disque: Partial<OperationsDisque> = {}) {
    this.#racine = racine
    this.#horloge = horloge
    this.#disque = { rename, ...disque }
  }

  async #verrouille<T>(id: string, tache: () => Promise<T>): Promise<T> {
    const precedente = this.#verrous.get(id) ?? Promise.resolve()
    const suite = precedente.then(tache, tache)
    const queue = suite.catch(() => undefined)
    this.#verrous.set(id, queue)
    try {
      return await suite
    } finally {
      if (this.#verrous.get(id) === queue) this.#verrous.delete(id)
    }
  }

  async lire(id: ObjetId): Promise<Result<Objet, ErreurStockage>> {
    const chemin = cheminObjet(this.#racine, id)
    if (chemin === null) return err({ code: 'chemin_hors_racine', id })
    return this.#lireFichier(chemin, id)
  }

  async lister(type: TypeObjet): Promise<readonly Objet[]> {
    return (await this.listerAvecAnomalies(type)).objets
  }

  /** Comme `lister`, mais signale aussi les fichiers invalides (sans jamais lever). */
  async listerAvecAnomalies(type: TypeObjet): Promise<{ objets: readonly Objet[]; anomalies: readonly Anomalie[] }> {
    const dossier = sousRacine(this.#racine, DOSSIER_PAR_TYPE[type])
    const objets: Objet[] = []
    const anomalies: Anomalie[] = []
    const noms = dossier === null ? [] : await readdir(dossier).catch(() => [] as string[])
    for (const nom of noms.toSorted((x, y) => Number(x > y) - Number(x < y))) {
      if (!nom.endsWith('.md')) continue
      const id = nom.slice(0, -3)
      const chemin = dossier === null ? null : join(dossier, nom)
      if (chemin === null) continue
      const r = await this.#lireFichier(chemin, id)
      if (r.ok) objets.push(r.valeur)
      else anomalies.push({ fichier: chemin, id, detail: r.erreur.code === 'fichier_invalide' ? r.erreur.detail : r.erreur.code })
    }
    return { objets, anomalies }
  }

  ecrire(objet: Objet, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurStockage>> {
    return this.#verrouille(objet.id, () => this.#ecrire(objet, auteur, note))
  }

  async #ecrire(objet: Objet, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurStockage>> {
    const chemin = cheminObjet(this.#racine, objet.id)
    if (chemin === null) return err({ code: 'chemin_hors_racine', id: objet.id })
    const texte = serialiser(objet)
    await this.#reconcilier(objet.id)
    await this.#archiver(objet.id, chemin, auteur, note)
    await this.#ecrireAtomique(objet.id, chemin, texte)
    return ok(objet)
  }

  supprimer(id: ObjetId, auteur: string): Promise<Result<void, ErreurStockage>> {
    return this.#verrouille(id, () => this.#supprimer(id, auteur))
  }

  async #supprimer(id: ObjetId, auteur: string): Promise<Result<void, ErreurStockage>> {
    const chemin = cheminObjet(this.#racine, id)
    const corbeille = cheminCorbeille(this.#racine, id)
    if (chemin === null || corbeille === null) return err({ code: 'chemin_hors_racine', id })
    if (!(await existe(chemin))) return err({ code: 'objet_introuvable', id })
    if (!(await estFichier(chemin))) return err({ code: 'chemin_hors_racine', id })
    await this.#reconcilier(id)
    await this.#archiver(id, chemin, auteur)
    await mkdir(dirname(corbeille), { recursive: true })
    await this.#disque.rename(chemin, corbeille)
    const courante = this.#cheminCourante(id)
    if (courante !== null) await rm(courante, { force: true })
    return ok(undefined)
  }

  enregistrerModificationExterne(id: ObjetId): Promise<boolean> {
    return this.#verrouille(id, () => this.#reconcilier(id))
  }

  async #reconcilier(id: ObjetId): Promise<boolean> {
    const chemin = cheminObjet(this.#racine, id)
    const courante = this.#cheminCourante(id)
    if (chemin === null || courante === null || !(await estFichier(chemin))) return false
    const contenu = await readFile(chemin, 'utf8')
    const connu = await readFile(courante, 'utf8').catch(() => null)
    if (contenu === connu) return false
    if (connu !== null) {
      // Dernière version écrite par l'application : conservée telle quelle avant la modification externe.
      const x = analyser(connu)
      await this.#copier(id, connu, x.ok ? x.valeur.modifiePar : INCONNU, false)
    }
    await this.#copier(id, contenu, INCONNU, true)
    await this.#ecrireCourante(courante, contenu)
    return true
  }

  /** À appeler au démarrage : prend en compte les modifications faites application arrêtée. */
  async reconcilierTout(): Promise<readonly ObjetId[]> {
    const modifies: ObjetId[] = []
    for (const type of TYPES_OBJET) {
      const dossier = sousRacine(this.#racine, DOSSIER_PAR_TYPE[type])
      const noms = dossier === null ? [] : await readdir(dossier).catch(() => [] as string[])
      for (const nom of noms.toSorted((x, y) => Number(x > y) - Number(x < y))) {
        const id = SchemaObjetId.safeParse(nom.endsWith('.md') ? nom.slice(0, -3) : '')
        if (id.success && (await this.enregistrerModificationExterne(id.data))) modifies.push(id.data)
      }
    }
    return modifies
  }

  async versions(id: ObjetId): Promise<readonly Version[]> {
    const dossier = cheminHistorique(this.#racine, id)
    const noms = dossier === null ? [] : await readdir(dossier).catch(() => [] as string[])
    const versions: Array<Version & { n: number }> = []
    for (const nom of noms) {
      if (!nom.endsWith('.md')) continue
      const ref = nom.slice(0, -3)
      const m = NOM_VERSION.exec(ref)
      if (!m) continue
      const [, date, auteur, n, hors] = m
      if (date === undefined || auteur === undefined) continue
      versions.push({
        id, ref, date: date.replace(/T(\d{2})-(\d{2})-(\d{2})/, 'T$1:$2:$3'), auteur, horsApplication: hors !== undefined,
        note: hors === undefined && dossier !== null ? await this.#lireNote(dossier, ref) : null, n: Number(n ?? 1),
      })
    }
    versions.sort((a, b) => {
      if (a.date === b.date) return a.n - b.n
      if (a.date < b.date) return -1
      return 1
    })
    return versions.map((v) => ({ id: v.id, ref: v.ref, date: v.date, auteur: v.auteur, horsApplication: v.horsApplication, note: v.note }))
  }

  async lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> {
    const dossier = cheminHistorique(this.#racine, id)
    if (dossier === null || !NOM_VERSION.test(ref)) return err({ code: 'version_introuvable', id, ref })
    const chemin = sousRacine(dossier, `${ref}.md`)
    if (chemin === null || !(await existe(chemin))) return err({ code: 'version_introuvable', id, ref })
    return this.#lireFichier(chemin, id)
  }

  #cheminCourante(id: string): string | null {
    const dossier = cheminHistorique(this.#racine, id)
    return dossier === null ? null : join(dossier, COURANTE)
  }

  /** Écrit la copie « dernière écriture » sans jamais suivre un lien symbolique (dossiers et fichier). */
  async #ecrireCourante(courante: string, texte: string): Promise<void> {
    const dossier = dirname(courante)
    for (const d of [dirname(dossier), dossier]) {
      const info = await lstat(d).catch(() => null)
      if (info?.isSymbolicLink()) throw new Error('historique invalide : lien symbolique')
    }
    await mkdir(dossier, { recursive: true })
    const temporaire = join(dossier, `.${randomBytes(6).toString('hex')}.tmp`)
    try {
      await writeFile(temporaire, texte, { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, courante)
    } finally {
      await rm(temporaire, { force: true })
    }
  }

  /** Copie la version courante dans l'historique, sauf si l'entrée la plus récente a déjà ce contenu. */
  async #archiver(id: string, chemin: string, auteur: string, note?: NoteModification): Promise<void> {
    if (!(await estFichier(chemin))) return
    await this.#copier(id, await readFile(chemin, 'utf8'), auteur, false, true, note)
  }

  /** Note de l'écriture qui a remplacé la version `ref` : jamais une erreur (absente, illisible, invalide ou lien symbolique : `null`). */
  async #lireNote(dossier: string, ref: string): Promise<NoteModification | null> {
    const chemin = sousRacine(dossier, `${ref}${SUFFIXE_NOTE}`)
    if (chemin === null) return null
    try {
      const info = await lstat(chemin)
      if (!info.isFile() || info.size > TAILLE_NOTE_MAX) return null
      const brut: unknown = parse(await readFile(chemin, 'utf8'), { schema: 'core' })
      const lue = SchemaNote.safeParse(avecNomDeSource(versCamelCase(brut)))
      return lue.success ? lue.data : null
    } catch {
      return null
    }
  }

  /** Écrit le compagnon de la version `nom` (création exclusive) ; un compagnon déjà là (ou posé en lien symbolique) n'est ni suivi ni remplacé. */
  async #ecrireNote(dossier: string, nom: string, note: NoteModification): Promise<void> {
    const chemin = sousRacine(dossier, `${nom.slice(0, -3)}${SUFFIXE_NOTE}`)
    const valide = SchemaNote.safeParse(note)
    if (chemin === null || !valide.success) return
    const { action, motif, snapshot, canal, saisie, source } = valide.data
    // Clés nulles omises : un compagnon d'avant UX-E13 reste identique, une saisie de l'assistant porte `canal` et `saisie` (F03), et le genre et le nom
    // de sa source s'il y en a une (UX-E13-L3 : jamais le texte de la source ; `nom` omis s'il est nul).
    const champs = {
      action, ...(motif === null ? {} : { motif }), ...(snapshot === null ? {} : { snapshot }), ...(canal === null ? {} : { canal }), ...(saisie === null ? {} : { saisie }),
      ...(source === null ? {} : { source: { genre: source.genre, ...(source.nom === null ? {} : { nom: source.nom }) } }),
    }
    try {
      await writeFile(chemin, stringify(versSnakeCase(champs), { schema: 'core', lineWidth: 0 }), { encoding: 'utf8', flag: 'wx' })
    } catch (e) {
      if ((e as { code?: string }).code !== 'EEXIST') throw e
    }
  }

  async #copier(id: string, contenu: string, auteur: string, horsApplication: boolean, sansDoublon = false, note?: NoteModification): Promise<void> {
    const dossier = cheminHistorique(this.#racine, id)
    if (dossier === null) return
    for (const d of [dirname(dossier), dossier]) {
      if ((await lstat(d).catch(() => null))?.isSymbolicLink()) throw new Error('historique invalide : lien symbolique')
    }
    await mkdir(dossier, { recursive: true })
    if (sansDoublon) {
      const noms = (await readdir(dossier)).filter((n) => NOM_VERSION.test(n.slice(0, -3)) && n.endsWith('.md')).sort((x, y) => Number(x > y) - Number(x < y))
      const derniere = noms.at(-1)
      if (derniere !== undefined && (await readFile(join(dossier, derniere), 'utf8')) === contenu) return
    }
    const base = `${this.#horloge.maintenant().replaceAll(':', '-')}-${assainir(auteur)}`
    const fin = horsApplication ? SUFFIXE_HORS_APPLICATION : ''
    let nom = `${base}${fin}.md`
    let n = 2
    while (await existe(join(dossier, nom))) {
      nom = `${base}~${n}${fin}.md`
      n += 1
    }
    await writeFile(join(dossier, nom), contenu, { encoding: 'utf8', flag: 'wx' })
    if (note !== undefined && !horsApplication) await this.#ecrireNote(dossier, nom, note)
  }

  async #ecrireAtomique(id: string, chemin: string, texte: string): Promise<void> {
    await mkdir(dirname(chemin), { recursive: true })
    const courante = this.#cheminCourante(id)
    const ancienne = courante === null ? null : await readFile(courante, 'utf8').catch(() => null)
    const temporaire = join(dirname(chemin), `.${randomBytes(6).toString('hex')}.tmp`)
    try {
      const f = await open(temporaire, 'wx')
      try {
        await f.writeFile(texte, 'utf8')
        await f.sync()
      } finally {
        await f.close()
      }
      // La copie « dernière écriture » précède le rename : l'observateur ne prend jamais une écriture de l'application pour une modification externe.
      if (courante !== null) await this.#ecrireCourante(courante, texte)
      await this.#disque.rename(temporaire, chemin)
    } catch (e) {
      await rm(temporaire, { force: true })
      if (courante !== null) {
        if (ancienne === null) await rm(courante, { force: true })
        else await this.#ecrireCourante(courante, ancienne)
      }
      throw e
    }
  }

  async #lireFichier(chemin: string, id: string): Promise<Result<Objet, ErreurStockage>> {
    let info
    try {
      info = await lstat(chemin)
    } catch {
      return err({ code: 'objet_introuvable', id })
    }
    if (info.isSymbolicLink() || !info.isFile()) return err({ code: 'chemin_hors_racine', id })
    const r = analyser(await readFile(chemin, 'utf8'))
    if (!r.ok) return err({ code: 'fichier_invalide', id, detail: r.erreur })
    if (r.valeur.id !== id) return err({ code: 'fichier_invalide', id, detail: `id : le fichier contient ${r.valeur.id}` })
    return ok(r.valeur)
  }
}
