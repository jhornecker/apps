import { err, ok, type Evaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiValidee } from './evaluation-commun.ts'

/**
 * Valide l'évaluation (UX-E10-F07, RG-EVA-10, LLD N7-7, N7-11) : brouillon → validée, date et auteur posés ; graphe validé exigé
 * (`graphe_non_valide`). Ensuite plus rien ne change, sauf les créations (NC, ADR). La note de niveau 3 et le signal
 * `revue_architecture` se calculent à la lecture : aucune écriture sur l'application.
 */
export const validerEvaluation =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'validerEvaluation', entree.id, (e, par, le) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      if (e.grapheValideLe === null) return err(validation('graphe', 'graphe_non_valide'))
      return ok({ statut: 'validee', valideeLe: le, valideePar: par })
    })
