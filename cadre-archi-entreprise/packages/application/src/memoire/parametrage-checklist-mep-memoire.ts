import { err, erreursPointsChecklist, MODELE_CADRE, ModeleChecklistMep, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { EtatParametrageChecklistMep, ParametrageChecklistMep } from '../ports/parametrage-checklist-mep.ts'

/** Modèle de checklist en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture : modèle Cadre et erreur, écriture refusée). */
export class ParametrageChecklistMepMemoire implements ParametrageChecklistMep {
  #modele: ModeleChecklistMep | null
  readonly #invalide: boolean

  constructor(modele?: unknown, invalide = false) {
    this.#modele = modele === undefined ? null : ModeleChecklistMep.parse(modele)
    this.#invalide = invalide
  }

  async lire(): Promise<EtatParametrageChecklistMep> {
    if (this.#invalide) return { modele: MODELE_CADRE, erreur: 'yaml_invalide', source: 'defaut' }
    return this.#modele === null ? { modele: MODELE_CADRE, erreur: null, source: 'defaut' } : { modele: this.#modele, erreur: null, source: 'fichier' }
  }

  async ecrire(modele: ModeleChecklistMep): Promise<Result<ModeleChecklistMep, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const suivant = ModeleChecklistMep.safeParse(modele)
    if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
    const regle = erreursPointsChecklist(suivant.data.points)[0]
    if (regle !== undefined) return err(regle)
    this.#modele = suivant.data
    return ok(suivant.data)
  }
}
