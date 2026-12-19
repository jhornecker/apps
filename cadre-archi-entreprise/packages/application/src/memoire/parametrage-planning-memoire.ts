import { err, ok, PARAMETRAGE_PLANNING_PAR_DEFAUT, ParametragePlanning as Schema, type ErreurMetier, type ParametragePlanning as Parametrage, type Result } from '@cadre/domaine'
import type { EtatParametragePlanning, ParametragePlanning } from '../ports/parametrage-planning.ts'

/** Paramétrage du planning en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture : défaut et erreur, écriture refusée). */
export class ParametragePlanningMemoire implements ParametragePlanning {
  #parametrage: Parametrage
  readonly #invalide: boolean

  constructor(parametrage?: unknown, invalide = false) {
    this.#parametrage = parametrage === undefined ? PARAMETRAGE_PLANNING_PAR_DEFAUT : Schema.parse(parametrage)
    this.#invalide = invalide
  }

  async lire(): Promise<EtatParametragePlanning> {
    if (this.#invalide) return { parametrage: PARAMETRAGE_PLANNING_PAR_DEFAUT, erreur: 'yaml_invalide', source: 'defaut' }
    return { parametrage: this.#parametrage, erreur: null, source: this.#parametrage.duree_max_trimestres === PARAMETRAGE_PLANNING_PAR_DEFAUT.duree_max_trimestres ? 'defaut' : 'fichier' }
  }

  async ecrire(parametrage: Parametrage): Promise<Result<Parametrage, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const suivant = Schema.safeParse(parametrage)
    if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    this.#parametrage = suivant.data
    return ok(suivant.data)
  }
}
