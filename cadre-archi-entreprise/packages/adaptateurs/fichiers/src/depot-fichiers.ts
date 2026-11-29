import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, open, readdir, readFile, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { err, ok, type Objet, type ObjetId, type Result, type TypeObjet } from '@cadre/domaine'
import type { DepotObjets, ErreurStockage, Horloge, Version } from '@cadre/application'
import { cheminCorbeille, cheminHistorique, cheminObjet, DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'
import { analyser, serialiser } from './format.ts'

export type Anomalie = { readonly fichier: string; readonly id: string; readonly detail: string }

/** Opérations disque remplaçables en test (simulation de panne). */
export type OperationsDisque = { rename: typeof rename }

const SUFFIXE_HORS_APPLICATION = '-hors-application'
const NOM_VERSION = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z)-(.+?)(?:~(\d+))?(-hors-application)?$/

const assainir = (auteur: string): string => auteur.replace(/[^A-Za-z0-9._-]/g, '_') || '_'
const existe = async (chemin: string): Promise<boolean> => lstat(chemin).then(() => true, () => false)
/** Fichier ordinaire : un lien symbolique n'en est pas un (il n'est jamais suivi ni copié). */
const estFichier = async (chemin: string): Promise<boolean> => lstat(chemin).then((i) => i.isFile(), () => false)

export class DepotFichiers implements DepotObjets {
  readonly #racine: string
  readonly #horloge: Horloge
  readonly #disque: OperationsDisque

  constructor(racine: string, horloge: Horloge, disque: Partial<OperationsDisque> = {}) {
    this.#racine = racine
    this.#horloge = horloge
    this.#disque = { rename, ...disque }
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
    for (const nom of noms.sort()) {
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

  async ecrire(objet: Objet, auteur: string): Promise<Result<Objet, ErreurStockage>> {
    const chemin = cheminObjet(this.#racine, objet.id)
    if (chemin === null) return err({ code: 'chemin_hors_racine', id: objet.id })
    const texte = serialiser(objet)
    await this.#archiver(objet.id, chemin, auteur)
    await this.#ecrireAtomique(chemin, texte)
    return ok(objet)
  }

  async supprimer(id: ObjetId, auteur: string): Promise<Result<void, ErreurStockage>> {
    const chemin = cheminObjet(this.#racine, id)
    const corbeille = cheminCorbeille(this.#racine, id)
    if (chemin === null || corbeille === null) return err({ code: 'chemin_hors_racine', id })
    if (!(await existe(chemin))) return err({ code: 'objet_introuvable', id })
    if (!(await estFichier(chemin))) return err({ code: 'chemin_hors_racine', id })
    await this.#archiver(id, chemin, auteur)
    await mkdir(dirname(corbeille), { recursive: true })
    await this.#disque.rename(chemin, corbeille)
    return ok(undefined)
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
      versions.push({ id, ref, date: date.replace(/T(\d{2})-(\d{2})-(\d{2})/, 'T$1:$2:$3'), auteur, horsApplication: hors !== undefined, n: Number(n ?? 1) })
    }
    versions.sort((a, b) => (a.date === b.date ? a.n - b.n : a.date < b.date ? -1 : 1))
    return versions.map((v) => ({ id: v.id, ref: v.ref, date: v.date, auteur: v.auteur, horsApplication: v.horsApplication }))
  }

  async lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> {
    const dossier = cheminHistorique(this.#racine, id)
    if (dossier === null || !NOM_VERSION.test(ref)) return err({ code: 'version_introuvable', id, ref })
    const chemin = sousRacine(dossier, `${ref}.md`)
    if (chemin === null || !(await existe(chemin))) return err({ code: 'version_introuvable', id, ref })
    return this.#lireFichier(chemin, id)
  }

  /** Copie la version courante dans l'historique (avant écriture ou suppression). */
  async #archiver(id: string, chemin: string, auteur: string, horsApplication = false): Promise<void> {
    if (!(await estFichier(chemin))) return
    const dossier = cheminHistorique(this.#racine, id)
    if (dossier === null) return
    await mkdir(dossier, { recursive: true })
    const base = `${this.#horloge.maintenant().replace(/:/g, '-')}-${assainir(auteur)}`
    const fin = horsApplication ? SUFFIXE_HORS_APPLICATION : ''
    let nom = `${base}${fin}.md`
    for (let n = 2; await existe(join(dossier, nom)); n++) nom = `${base}~${n}${fin}.md`
    await copyFile(chemin, join(dossier, nom), constants.COPYFILE_EXCL)
  }

  async #ecrireAtomique(chemin: string, texte: string): Promise<void> {
    await mkdir(dirname(chemin), { recursive: true })
    const temporaire = join(dirname(chemin), `.${randomBytes(6).toString('hex')}.tmp`)
    try {
      const f = await open(temporaire, 'wx')
      try {
        await f.writeFile(texte, 'utf8')
        await f.sync()
      } finally {
        await f.close()
      }
      await this.#disque.rename(temporaire, chemin)
    } catch (e) {
      await rm(temporaire, { force: true })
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
