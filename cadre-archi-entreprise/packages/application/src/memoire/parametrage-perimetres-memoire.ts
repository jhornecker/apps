import { avecPerimetre, err, ok, PARAMETRAGE_PERIMETRES_PAR_DEFAUT, ParametragePerimetres as Parametrage, type ErreurMetier, type PerimetreUtilisateur, type Result } from '@cadre/domaine'
import type { EtatParametragePerimetres, ParametragePerimetres } from '../ports/parametrage-perimetres.ts'

/** Périmètres déclarés en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture : défaut et erreur, écriture refusée). */
export class ParametragePerimetresMemoire implements ParametragePerimetres {
  #parametrage: Parametrage
  readonly #invalide: boolean

  constructor(parametrage?: unknown, invalide = false) {
    this.#parametrage = parametrage === undefined ? PARAMETRAGE_PERIMETRES_PAR_DEFAUT : Parametrage.parse(parametrage)
    this.#invalide = invalide
  }

  async lire(): Promise<EtatParametragePerimetres> {
    if (this.#invalide) return { parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, erreur: 'yaml_invalide', source: 'defaut' }
    return { parametrage: this.#parametrage, erreur: null, source: this.#parametrage.utilisateurs.length === 0 ? 'defaut' : 'fichier' }
  }

  async ecrire(utilisateur: string, perimetre: PerimetreUtilisateur): Promise<Result<Parametrage, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const suivant = Parametrage.safeParse(avecPerimetre(this.#parametrage, utilisateur, perimetre))
    if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    this.#parametrage = suivant.data
    return ok(suivant.data)
  }
}
