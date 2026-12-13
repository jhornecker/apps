import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { avecPerimetre, err, ok, PARAMETRAGE_PERIMETRES_PAR_DEFAUT, ParametragePerimetres as Schema, type ErreurMetier, type PerimetreUtilisateur, type Result } from '@cadre/domaine'
import type { CacheReferentiel, EtatParametragePerimetres, ParametragePerimetres } from '@cadre/application'
import { parse, stringify, YAMLParseError } from 'yaml'
import { sousRacine } from './chemins.ts'

const NOM = 'perimetres.yaml'
/** Mille personnes au plus, quelques lignes chacune : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 512 * 1024

type Parametrage = ReturnType<typeof Schema.parse>

/**
 * `parametrage/perimetres.yaml` (LLD flash-profil 2.3). Le chemin dérive de la racine, jamais d'une saisie. Relu à chaque lecture. Fichier absent : le défaut.
 * Fichier invalide : le dernier valide reste servi et `erreur` décrit le problème (chemin et code, jamais le contenu) ; il n'est jamais écrasé (`yaml_invalide`).
 * Écriture atomique (temporaire puis `rename`), sérialisée dans le processus.
 */
export class ParametragePerimetresFichiers implements ParametragePerimetres, CacheReferentiel {
  readonly #racine: string
  #dernierValide: Parametrage | null = null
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

  async lire(): Promise<EtatParametragePerimetres> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return this.#echec('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        this.#dernierValide = null
        return { parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, erreur: null, source: 'defaut' }
      }
      return this.#echec('fichier_illisible')
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return this.#echec(e instanceof YAMLParseError ? `yaml_invalide:${String(e.linePos?.[0]?.line ?? 0)}` : 'yaml_invalide')
    }
    const lu = Schema.safeParse(brut === null || brut === undefined ? {} : brut)
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return this.#echec(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    this.#dernierValide = lu.data
    return { parametrage: lu.data, erreur: null, source: 'fichier' }
  }

  ecrire(utilisateur: string, perimetre: PerimetreUtilisateur): Promise<Result<Parametrage, ErreurMetier>> {
    const tache = this.#file.then(async (): Promise<Result<Parametrage, ErreurMetier>> => {
      // Lecture et modification dans la file : deux écritures concurrentes s'appliquent l'une après l'autre, aucune ne se perd.
      const courant = await this.lire()
      if (courant.erreur !== null) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
      const suivant = Schema.safeParse(avecPerimetre(courant.parametrage, utilisateur, perimetre))
      if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const chemin = this.#chemin()
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, stringify(suivant.data, { schema: 'core', lineWidth: 0 }), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      this.#dernierValide = suivant.data
      return ok(suivant.data)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }

  #echec(erreur: string): EtatParametragePerimetres {
    return this.#dernierValide === null
      ? { parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, erreur, source: 'defaut' }
      : { parametrage: this.#dernierValide, erreur, source: 'fichier' }
  }
}
