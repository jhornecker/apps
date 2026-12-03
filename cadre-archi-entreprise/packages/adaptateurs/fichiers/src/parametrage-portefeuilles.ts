import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import chokidar, { type FSWatcher } from 'chokidar'
import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles, ParametresBudget } from '@cadre/domaine'
import type { EcrivainParametragePortefeuilles, EtatParametragePortefeuilles, LecteurParametragePortefeuilles, NouveauPortefeuille, ParametrageBudgetEcrit } from '@cadre/application'
import { isMap, isSeq, parse, parseDocument, YAMLParseError } from 'yaml'
import { versCamelCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'portefeuilles.yaml'
/** Un paramétrage de portefeuilles est court : au-delà, le fichier est refusé (jamais lu en entier). */
const TAILLE_MAX = 256 * 1024

/** Un champ facultatif vide n'est pas écrit dans le fichier. */
const sansVide = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined))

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
export class ParametragePortefeuillesFichiers implements LecteurParametragePortefeuilles, EcrivainParametragePortefeuilles {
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
   * Réécrit la partie budget (UX-E03) en gardant le reste du fichier : clé `budget`, puis `cout_jour_squad` (l'ancien `cout_jh` est lu, puis remplacé à la réécriture) et `enveloppes` des portefeuilles
   * listés. Champs vides ou par défaut omis. Avant d'écrire, la version courante est copiée dans
   * `_historique/PARAMETRAGE-PORTEFEUILLES/<instant>-<auteur>.yaml` ; écriture atomique, résultat validé avant d'être écrit.
   */
  definirBudget(parametrage: ParametrageBudgetEcrit, auteur: string, instant: string): Promise<boolean> {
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
      const courant = (doc.toJS() ?? {}) as { portefeuilles?: { code?: unknown }[] }
      const existants = Array.isArray(courant.portefeuilles) ? courant.portefeuilles.map((x) => x.code) : []
      if (parametrage.portefeuilles.some((p) => !existants.includes(p.code))) return false
      if (doc.contents === null) doc.contents = doc.createNode({}) as never
      const defaut = ParametresBudget.parse({})
      const b = parametrage.budget
      const global: Record<string, unknown> = {}
      if (b.debutExerciceMois !== defaut.debutExerciceMois) global['debut_exercice_mois'] = b.debutExerciceMois
      if (b.coutJourSquad !== defaut.coutJourSquad) global['cout_jour_squad'] = b.coutJourSquad
      if (b.coefficientProjet !== defaut.coefficientProjet) global['coefficient_projet'] = b.coefficientProjet
      if (b.enveloppesGlobales.length > 0) global['enveloppes_globales'] = b.enveloppesGlobales.map((e) => sansVide({ exercice: e.exercice, capex: e.capex, opex: e.opex, revex: e.revex }))
      if (b.seuilAllongerTrimestres !== defaut.seuilAllongerTrimestres) global['seuil_allonger_trimestres'] = b.seuilAllongerTrimestres
      if (b.seuilStafferTrimestres !== defaut.seuilStafferTrimestres) global['seuil_staffer_trimestres'] = b.seuilStafferTrimestres
      if (Object.keys(global).length > 0) doc.set('budget', doc.createNode(global))
      else doc.delete('budget')
      const liste = doc.get('portefeuilles', true)
      if (isSeq(liste)) {
        for (const item of liste.items) {
          if (!isMap(item)) continue
          const p = parametrage.portefeuilles.find((x) => x.code === item.get('code'))
          if (p === undefined) continue
          item.delete('cout_jh')
          if (p.coutJourSquad === null) item.delete('cout_jour_squad')
          else item.set('cout_jour_squad', p.coutJourSquad)
          if (p.enveloppes.length === 0) item.delete('enveloppes')
          else item.set('enveloppes', doc.createNode(p.enveloppes.map((e) => sansVide({ exercice: e.exercice, capex: e.capex, opex: e.opex }))))
        }
      }
      const valide = ParametragePortefeuilles.safeParse(versCamelCase(doc.toJS()))
      if (!valide.success) throw new Error('parametrage_invalide')
      if (texte !== '') {
        const historique = sousRacine(this.#racine, '_historique', 'PARAMETRAGE-PORTEFEUILLES')
        if (historique === null) throw new Error('chemin_refuse')
        await mkdir(historique, { recursive: true })
        const nom = `${instant.replaceAll(/[^0-9A-Za-z]/g, '-')}-${auteur.replaceAll(/[^0-9A-Za-z._-]/g, '_')}.yaml`
        await writeFile(join(historique, nom), texte, { encoding: 'utf8', flag: 'wx' })
      }
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, doc.toString(), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      await this.#charger()
      return true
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
