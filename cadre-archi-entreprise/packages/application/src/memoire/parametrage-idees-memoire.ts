import { err, ok, REGLAGES_IDEES_PAR_DEFAUT, ReglagesIdees, type ErreurMetier, type Result } from '@cadre/domaine'
import type { EtatParametrageIdees, ParametrageIdees } from '../ports/parametrage-idees.ts'

/** Réglages des idées en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture : défaut et erreur, écriture refusée). */
export class ParametrageIdeesMemoire implements ParametrageIdees {
  #reglages: ReglagesIdees | null
  readonly #invalide: boolean

  constructor(reglages?: unknown, invalide = false) {
    this.#reglages = reglages === undefined ? null : ReglagesIdees.parse(reglages)
    this.#invalide = invalide
  }

  async lire(): Promise<EtatParametrageIdees> {
    if (this.#invalide) return { reglages: REGLAGES_IDEES_PAR_DEFAUT, erreur: 'yaml_invalide', source: 'defaut' }
    return this.#reglages === null ? { reglages: REGLAGES_IDEES_PAR_DEFAUT, erreur: null, source: 'defaut' } : { reglages: this.#reglages, erreur: null, source: 'fichier' }
  }

  async ecrire(reglages: ReglagesIdees): Promise<Result<ReglagesIdees, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const suivant = ReglagesIdees.safeParse(reglages)
    if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    this.#reglages = suivant.data
    return ok(suivant.data)
  }
}
