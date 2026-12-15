import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { err, ok, REGLAGES_IDEES_PAR_DEFAUT, ReglagesIdees, type ErreurMetier, type Result } from '@cadre/domaine'
import type { CacheReferentiel, EtatParametrageIdees, ParametrageIdees } from '@cadre/application'
import { parse, stringify, YAMLParseError } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'ideation.yaml'
/** Deux réglages : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 16 * 1024

/**
 * `parametrage/ideation.yaml` (`duree_vie_jours`, `rappel_jours`), LLD ideation § 5 bis.2. Le chemin dérive de la racine, jamais d'une saisie. Relu à chaque lecture,
 * donc pris en compte sans redémarrage. Fichier absent : le défaut. Fichier invalide : le dernier valide reste servi, `erreur` décrit le problème (code, jamais le
 * contenu) et le fichier n'est jamais écrasé. Écriture atomique (temporaire puis `rename`), sérialisée dans le processus.
 */
export class ParametrageIdeesFichiers implements ParametrageIdees, CacheReferentiel {
  readonly #racine: string
  #dernierValide: ReglagesIdees | null = null
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#racine = racine
  }

  #chemin(): string {
    const c = sousRacine(this.#racine, 'parametrage', NOM)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }

  /** Vide le « dernier paramétrage valide » : après un chargement, il vient de l'ancien référentiel (port `CacheReferentiel`). */
  vider(): void {
    this.#dernierValide = null
  }

  async lire(): Promise<EtatParametrageIdees> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return this.#echec('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        this.#dernierValide = null
        return { reglages: REGLAGES_IDEES_PAR_DEFAUT, erreur: null, source: 'defaut' }
      }
      return this.#echec('fichier_illisible')
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return this.#echec(e instanceof YAMLParseError ? `yaml_invalide:${String(e.linePos?.[0]?.line ?? 0)}` : 'yaml_invalide')
    }
    const lu = ReglagesIdees.safeParse(brut === null || brut === undefined ? {} : versCamelCase(brut))
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return this.#echec(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    this.#dernierValide = lu.data
    return { reglages: lu.data, erreur: null, source: 'fichier' }
  }

  ecrire(reglages: ReglagesIdees): Promise<Result<ReglagesIdees, ErreurMetier>> {
    const tache = this.#file.then(async (): Promise<Result<ReglagesIdees, ErreurMetier>> => {
      const courant = await this.lire()
      if (courant.erreur !== null) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
      const suivant = ReglagesIdees.safeParse(reglages)
      if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const chemin = this.#chemin()
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, stringify(versSnakeCase(suivant.data), { schema: 'core', lineWidth: 0 }), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      this.#dernierValide = suivant.data
      return ok(suivant.data)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }

  #echec(erreur: string): EtatParametrageIdees {
    return this.#dernierValide === null
      ? { reglages: REGLAGES_IDEES_PAR_DEFAUT, erreur, source: 'defaut' }
      : { reglages: this.#dernierValide, erreur, source: 'fichier' }
  }
}
