import { err, ok, PARAMETRAGE_DIRECTIONS_PAR_DEFAUT, ParametrageDirections as Parametrage, type Direction, type ErreurMetier, type Result } from '@cadre/domaine'
import type { EtatParametrageDirections, ParametrageDirections } from '../ports/parametrage-directions.ts'

/** Directions en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture : défaut et erreur, écriture refusée). */
export class ParametrageDirectionsMemoire implements ParametrageDirections {
  #parametrage: Parametrage
  readonly #invalide: boolean

  constructor(parametrage?: unknown, invalide = false) {
    this.#parametrage = parametrage === undefined ? PARAMETRAGE_DIRECTIONS_PAR_DEFAUT : Parametrage.parse(parametrage)
    this.#invalide = invalide
  }

  async lire(): Promise<EtatParametrageDirections> {
    if (this.#invalide) return { parametrage: PARAMETRAGE_DIRECTIONS_PAR_DEFAUT, erreur: 'yaml_invalide', source: 'defaut' }
    return { parametrage: this.#parametrage, erreur: null, source: this.#parametrage.directions.length === 0 ? 'defaut' : 'fichier' }
  }

  async ecrire(directions: readonly Direction[]): Promise<Result<Parametrage, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const suivant = Parametrage.safeParse({ directions })
    if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    this.#parametrage = suivant.data
    return ok(suivant.data)
  }
}
