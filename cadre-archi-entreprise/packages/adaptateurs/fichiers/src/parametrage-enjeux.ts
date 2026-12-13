import { readFile, stat } from 'node:fs/promises'
import { PARAMETRAGE_ENJEUX_PAR_DEFAUT, ParametrageEnjeux } from '@cadre/domaine'
import type { CacheReferentiel, EtatParametrageEnjeux, LecteurParametrageEnjeux } from '@cadre/application'
import { parse, YAMLParseError } from 'yaml'
import { versCamelCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'enjeux.yaml'
/** Un paramétrage d'enjeux est minuscule : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 16 * 1024

/**
 * `parametrage/enjeux.yaml` (`max_strategiques`). Le chemin dérive de la racine, jamais d'une saisie. Relu à chaque lecture (fichier minuscule),
 * donc pris en compte sans redémarrage. Fichier absent : le défaut. Fichier invalide : le dernier valide reste servi et `erreur` décrit
 * le problème (chemin et code, jamais le contenu).
 */
export class ParametrageEnjeuxFichiers implements LecteurParametrageEnjeux, CacheReferentiel {
  readonly #racine: string
  #dernierValide: ParametrageEnjeux | null = null

  constructor(racine: string) {
    this.#racine = racine
  }

  /** Vide le « dernier paramétrage valide » : après un chargement, il vient de l'ancien référentiel (port `CacheReferentiel`). */
  vider(): void {
    this.#dernierValide = null
  }

  async lire(): Promise<EtatParametrageEnjeux> {
    const chemin = sousRacine(this.#racine, 'parametrage', NOM)
    if (chemin === null) throw new Error('chemin_refuse')
    let texte: string
    try {
      if ((await stat(chemin)).size > TAILLE_MAX) return this.#echec('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      this.#dernierValide = null
      return { parametrage: PARAMETRAGE_ENJEUX_PAR_DEFAUT, erreur: null, source: 'defaut' }
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return this.#echec(e instanceof YAMLParseError ? `yaml_invalide:${e.linePos?.[0]?.line ?? 0}` : 'yaml_invalide')
    }
    const lu = ParametrageEnjeux.safeParse(brut === null || brut === undefined ? {} : versCamelCase(brut))
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return this.#echec(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    this.#dernierValide = lu.data
    return { parametrage: lu.data, erreur: null, source: 'fichier' }
  }

  #echec(erreur: string): EtatParametrageEnjeux {
    return this.#dernierValide === null
      ? { parametrage: PARAMETRAGE_ENJEUX_PAR_DEFAUT, erreur, source: 'defaut' }
      : { parametrage: this.#dernierValide, erreur, source: 'fichier' }
  }
}
