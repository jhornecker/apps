import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import chokidar, { type FSWatcher } from 'chokidar'
import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles, type SurchargeTjm, type TjmGlobal } from '@cadre/domaine'
import type { CacheReferentiel, DemandeTjm, EcrivainEquipes, EcrivainParametragePortefeuilles, EcrivainTjm, EtatParametragePortefeuilles, LecteurParametragePortefeuilles, NouveauPortefeuille, NouvelleEquipe } from '@cadre/application'
import { type Document, isMap, isSeq, parse, parseDocument, YAMLParseError } from 'yaml'
import { versCamelCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'portefeuilles.yaml'
/** Un paramétrage de portefeuilles est court : au-delà, le fichier est refusé (jamais lu en entier). */
const TAILLE_MAX = 256 * 1024

export type OptionsParametragePortefeuilles = {
  /** Délai de stabilité d'un fichier avant relecture (ms). */
  readonly stabiliteMs?: number
  readonly surErreur?: (erreur: unknown) => void
}

/**
 * `parametrage/portefeuilles.yaml` : portefeuilles et origines. Le chemin dérive de la racine, jamais d'une saisie.
 * Un fichier invalide ne casse rien : le dernier paramétrage valide reste servi et `erreur` décrit le problème (chemin et code,
 * jamais le contenu). Sans `demarrer()`, chaque lecture relit le fichier ; après, un observateur recharge à chaud.
 * Les clés de l'extension Capacité sont tolérées et ignorées (le schéma ne les retient pas).
 */
/** Clés du fichier (snake_case) de l'enveloppe de coût et de la période d'une équipe ; `undefined` : non renseignée. */
const ENVELOPPE_EQUIPE = (e: NouvelleEquipe): readonly (readonly [string, number | string | undefined])[] => [
  ['internes', e.internes], ['cout_internes', e.coutInternes], ['externes', e.externes], ['cout_externes', e.coutExternes], ['debut', e.debut], ['fin', e.fin],
]

export class ParametragePortefeuillesFichiers implements LecteurParametragePortefeuilles, EcrivainParametragePortefeuilles, EcrivainEquipes, EcrivainTjm, CacheReferentiel {
  readonly #racine: string
  readonly #options: OptionsParametragePortefeuilles
  #dernierValide: ParametragePortefeuilles | null = null
  #cache: EtatParametragePortefeuilles | null = null
  #watcher: FSWatcher | null = null
  #file: Promise<void> = Promise.resolve()

  constructor(racine: string, options: OptionsParametragePortefeuilles = {}) {
    this.#racine = racine
    this.#options = options
  }

  async lire(): Promise<EtatParametragePortefeuilles> {
    if (this.#watcher === null || this.#cache === null) await this.#charger()
    return this.#cache ?? { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' }
  }

  /**
   * Vide le cache et le « dernier paramétrage valide » (port `CacheReferentiel`). Le dossier `parametrage/` a été remplacé : la surveillance, attachée à
   * l'ancien dossier, est refermée puis rouverte sur le nouveau (dans la file, sans bloquer l'appelant).
   */
  vider(): void {
    this.#dernierValide = null
    this.#cache = null
    const ancien = this.#watcher
    if (ancien === null) return
    this.#watcher = null
    this.#file = this.#file
      .then(async () => {
        await ancien.close()
        await this.demarrer()
      })
      .catch((e: unknown) => this.#options.surErreur?.(e))
  }

  /** Charge puis surveille le fichier : toute modification est prise en compte sans redémarrage. */
  async demarrer(): Promise<void> {
    if (this.#watcher !== null) return
    const dossier = sousRacine(this.#racine, 'parametrage')
    if (dossier === null) throw new Error('chemin_refuse')
    await mkdir(dossier, { recursive: true })
    await this.#charger()
    const watcher = chokidar.watch(dossier, {
      ignoreInitial: true,
      followSymlinks: false,
      depth: 0,
      awaitWriteFinish: { stabilityThreshold: this.#options.stabiliteMs ?? 100, pollInterval: 25 },
    })
    const surFichier = (chemin: string): void => {
      if (basename(chemin) === NOM) this.#file = this.#file.then(() => this.#charger()).catch((e: unknown) => this.#options.surErreur?.(e))
    }
    watcher.on('add', surFichier).on('change', surFichier).on('unlink', surFichier)
    watcher.on('error', (e) => this.#options.surErreur?.(e))
    this.#watcher = watcher
    await new Promise<void>((resolu) => watcher.once('ready', () => resolu()))
    // Une modification survenue pendant le démarrage du watcher n'est jamais perdue.
    await this.#charger()
  }

  /**
   * Ajoute un portefeuille en gardant le reste du fichier (clés, commentaires, extension Capacité). Écriture atomique, sérialisée
   * avec les rechargements ; le résultat est validé avant d'être écrit. Un fichier invalide n'est jamais écrasé (l'erreur est levée).
   */
  ajouter(portefeuille: NouveauPortefeuille): Promise<boolean> {
    const tache = this.#file.then(async () => {
      const chemin = sousRacine(this.#racine, 'parametrage', NOM)
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (chemin === null || dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      let texte = ''
      try {
        texte = await readFile(chemin, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
      const doc = parseDocument(texte, { schema: 'core' })
      if (doc.errors.length > 0) throw new Error('yaml_invalide')
      if (doc.contents === null) doc.set('portefeuilles', doc.createNode([]))
      const existants = doc.getIn(['portefeuilles'])
      const codes = Array.isArray((doc.toJS() as { portefeuilles?: unknown } | null)?.portefeuilles) ? ((doc.toJS() as { portefeuilles: { code?: unknown }[] }).portefeuilles.map((x) => x.code)) : []
      if (codes.includes(portefeuille.code)) return false
      const entree: Record<string, unknown> = { code: portefeuille.code, libelle: portefeuille.libelle }
      if (portefeuille.proprietaire !== null) entree['proprietaire'] = portefeuille.proprietaire
      if (portefeuille.instance !== null) entree['instance'] = portefeuille.instance
      if (portefeuille.plafondP1 !== null) entree['plafond_p1'] = portefeuille.plafondP1
      if (existants === undefined || existants === null) doc.setIn(['portefeuilles'], doc.createNode([entree]))
      else doc.addIn(['portefeuilles'], doc.createNode(entree))
      const valide = ParametragePortefeuilles.safeParse(versCamelCase(doc.toJS()))
      if (!valide.success) throw new Error('parametrage_invalide')
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, doc.toString(), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      await this.#charger()
      return true
    })
    this.#file = tache.then(() => undefined, () => undefined)
    return tache
  }

  /**
   * Remplace les champs d'un portefeuille existant (le code, son identité, n'est jamais modifié) : les autres clés de l'entrée, les
   * autres entrées et le reste du fichier sont conservés. Même écriture atomique et même sérialisation que `ajouter`. `false` : code inconnu.
   */
  remplacer(portefeuille: NouveauPortefeuille): Promise<boolean> {
    const tache = this.#file.then(async () => {
      const chemin = sousRacine(this.#racine, 'parametrage', NOM)
      if (chemin === null) throw new Error('chemin_refuse')
      let texte: string
      try {
        texte = await readFile(chemin, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false
        throw e
      }
      const doc = parseDocument(texte, { schema: 'core' })
      if (doc.errors.length > 0) throw new Error('yaml_invalide')
      const liste = doc.getIn(['portefeuilles'])
      if (!isSeq(liste)) return false
      const entree = liste.items.find((x) => isMap(x) && x.get('code') === portefeuille.code)
      if (!isMap(entree)) return false
      entree.set('libelle', portefeuille.libelle)
      const champs: [string, string | number | null][] = [['proprietaire', portefeuille.proprietaire], ['instance', portefeuille.instance], ['plafond_p1', portefeuille.plafondP1]]
      for (const [cle, valeur] of champs) {
        if (valeur === null) entree.delete(cle)
        else entree.set(cle, valeur)
      }
      const valide = ParametragePortefeuilles.safeParse(versCamelCase(doc.toJS()))
      if (!valide.success) throw new Error('parametrage_invalide')
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, doc.toString(), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      await this.#charger()
      return true
    })
    this.#file = tache.then(() => undefined, () => undefined)
    return tache
  }

  /**
   * Déclare une équipe dans la section `equipes:` en gardant le reste du fichier (clés, commentaires, extension Capacité). Même écriture
   * atomique et même sérialisation que `ajouter`. `false` : le code existe déjà (rien n'est écrit).
   */
  ajouterEquipe(equipe: NouvelleEquipe): Promise<boolean> {
    return this.#modifierEquipes(equipe, (doc, entree) => {
      const existantes = doc.getIn(['equipes'])
      if (isSeq(existantes)) {
        if (existantes.items.some((x) => isMap(x) && x.get('code') === equipe.code)) return false
        doc.addIn(['equipes'], doc.createNode(entree))
      } else doc.setIn(['equipes'], doc.createNode([entree]))
      return true
    })
  }

  /**
   * Remplace l'équipe de même code (le code n'est jamais modifié) : les autres clés de l'entrée, les autres équipes et le reste du fichier
   * sont conservés. `false` : code inconnu (rien n'est écrit, y compris sans fichier).
   */
  remplacerEquipe(equipe: NouvelleEquipe): Promise<boolean> {
    return this.#modifierEquipes(equipe, (doc) => {
      const liste = doc.getIn(['equipes'])
      if (!isSeq(liste)) return false
      const cible = liste.items.find((x) => isMap(x) && x.get('code') === equipe.code)
      if (!isMap(cible)) return false
      cible.set('libelle', equipe.libelle)
      if (equipe.portefeuille === null) cible.delete('portefeuille')
      else cible.set('portefeuille', equipe.portefeuille)
      cible.set('personnes', equipe.personnes)
      // Enveloppe de coût et période : facultatives, retirées du fichier quand elles sont effacées.
      for (const [cle, valeur] of ENVELOPPE_EQUIPE(equipe)) {
        if (valeur === undefined) cible.delete(cle)
        else cible.set(cle, valeur)
      }
      cible.set('active', equipe.active)
      return true
    }, false)
  }

  /** Lit, modifie, valide puis écrit atomiquement le YAML, sérialisé avec les rechargements. Un fichier invalide n'est jamais écrasé. */
  #modifierEquipes(equipe: NouvelleEquipe, appliquer: (doc: Document, entree: Record<string, unknown>) => boolean, creer = true): Promise<boolean> {
    const tache = this.#file.then(async () => {
      const chemin = sousRacine(this.#racine, 'parametrage', NOM)
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (chemin === null || dossier === null) throw new Error('chemin_refuse')
      let texte = ''
      try {
        texte = await readFile(chemin, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
        if (!creer) return false
      }
      const doc = parseDocument(texte, { schema: 'core' })
      if (doc.errors.length > 0) throw new Error('yaml_invalide')
      if (doc.contents === null) doc.set('equipes', doc.createNode([]))
      const entree: Record<string, unknown> = { code: equipe.code, libelle: equipe.libelle }
      if (equipe.portefeuille !== null) entree['portefeuille'] = equipe.portefeuille
      entree['personnes'] = equipe.personnes
      for (const [cle, valeur] of ENVELOPPE_EQUIPE(equipe)) if (valeur !== undefined) entree[cle] = valeur
      entree['active'] = equipe.active
      if (!appliquer(doc, entree)) return false
      const valide = ParametragePortefeuilles.safeParse(versCamelCase(doc.toJS()))
      if (!valide.success) throw new Error('parametrage_invalide')
      await mkdir(dossier, { recursive: true })
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, doc.toString(), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      await this.#charger()
      return true
    })
    this.#file = tache.then(() => undefined, () => undefined)
    return tache
  }

  /**
   * Écrit le TJM global (clé `tjm:`) en gardant le reste du fichier ; le fichier est créé s'il n'existe pas. Fusion partielle sous la file (clé absente = inchangée).
   * Même écriture atomique et même file que les portefeuilles et les équipes. Rend le TJM global résultant.
   */
  async definirTjmGlobal(tjm: { interne?: number | undefined; externe?: number | null | undefined }): Promise<TjmGlobal> {
    const r = await this.#modifierTjm<TjmGlobal>(true, (doc) => {
      let existant = doc.get('tjm')
      if (!isMap(existant)) {
        doc.set('tjm', doc.createNode({}))
        existant = doc.get('tjm')
      }
      if (!isMap(existant)) return null
      for (const [cle, valeur] of [['interne', tjm.interne], ['externe', tjm.externe]] as const) {
        if (valeur === undefined) continue
        if (valeur === null) existant.delete(cle)
        else existant.set(cle, valeur)
      }
      return (p) => p.tjm
    })
    if (r === null) throw new Error('parametrage_invalide')
    return r
  }

  /** Surcharge TJM d'un portefeuille (`tjm_interne`, `tjm_externe`) : fusion partielle, une valeur nulle retire la clé. `null` : code inconnu (rien n'est écrit). */
  definirTjmPortefeuille(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null> {
    return this.#modifierTjm(false, (doc) => this.#surcharger(doc, 'portefeuilles', code, tjm))
  }

  /** Surcharge TJM d'une équipe, comme `definirTjmPortefeuille`. */
  definirTjmEquipe(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null> {
    return this.#modifierTjm(false, (doc) => this.#surcharger(doc, 'equipes', code, tjm))
  }

  #surcharger(doc: Document, section: 'portefeuilles' | 'equipes', code: string, tjm: DemandeTjm): ((p: ParametragePortefeuilles) => SurchargeTjm) | null {
    const liste = doc.get(section)
    if (!isSeq(liste)) return null
    const entree = liste.items.find((x) => isMap(x) && x.get('code') === code)
    if (!isMap(entree)) return null
    for (const [cle, valeur] of [['tjm_interne', tjm.interne], ['tjm_externe', tjm.externe]] as const) {
      if (valeur === undefined) continue
      if (valeur === null) entree.delete(cle)
      else entree.set(cle, valeur)
    }
    return (p) => {
      const cible = p[section].find((x) => x.code === code)
      return { interne: cible?.tjmInterne ?? null, externe: cible?.tjmExterne ?? null }
    }
  }

  /** Lit, modifie, valide puis écrit atomiquement le YAML, dans la file d'écriture. `creer` : un fichier absent est créé (sinon `null`). Un fichier invalide n'est jamais écrasé. */
  #modifierTjm<T>(creer: boolean, appliquer: (doc: Document) => ((p: ParametragePortefeuilles) => T) | null): Promise<T | null> {
    const tache = this.#file.then(async () => {
      const chemin = sousRacine(this.#racine, 'parametrage', NOM)
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (chemin === null || dossier === null) throw new Error('chemin_refuse')
      let texte = ''
      try {
        texte = await readFile(chemin, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
        if (!creer) return null
      }
      const doc = parseDocument(texte, { schema: 'core' })
      if (doc.errors.length > 0) throw new Error('yaml_invalide')
      const resultat = appliquer(doc)
      if (resultat === null) return null
      const valide = ParametragePortefeuilles.safeParse(versCamelCase(doc.toJS()))
      if (!valide.success) throw new Error('parametrage_invalide')
      await mkdir(dossier, { recursive: true })
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, doc.toString(), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      await this.#charger()
      return resultat(valide.data)
    })
    this.#file = tache.then(() => undefined, () => undefined)
    return tache
  }

  /** Résolu quand les rechargements déjà déclenchés sont terminés (utile aux tests). */
  async attendre(): Promise<void> {
    await this.#file
  }

  async arreter(): Promise<void> {
    const watcher = this.#watcher
    this.#watcher = null
    await watcher?.close()
    await this.#file
  }

  async #charger(): Promise<void> {
    const chemin = sousRacine(this.#racine, 'parametrage', NOM)
    if (chemin === null) throw new Error('chemin_refuse')
    let texte: string
    try {
      if ((await stat(chemin)).size > TAILLE_MAX) return this.#echec('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      // Fichier absent (ou supprimé) : retour au défaut, sans erreur.
      this.#dernierValide = null
      this.#cache = { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' }
      return
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return this.#echec(e instanceof YAMLParseError ? `yaml_invalide:${e.linePos?.[0]?.line ?? 0}` : 'yaml_invalide')
    }
    const lu = ParametragePortefeuilles.safeParse(brut === null || brut === undefined ? {} : versCamelCase(brut))
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return this.#echec(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    this.#dernierValide = lu.data
    this.#cache = { parametrage: lu.data, erreur: null, source: 'fichier' }
  }

  #echec(erreur: string): void {
    this.#cache = this.#dernierValide === null
      ? { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur, source: 'defaut' }
      : { parametrage: this.#dernierValide, erreur, source: 'fichier' }
  }
}
