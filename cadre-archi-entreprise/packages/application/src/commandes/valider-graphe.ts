import { contradictionsOuvertes, err, ok, type Evaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiGrapheValide, refusSiValidee } from './evaluation-commun.ts'

/**
 * Valide le graphe (UX-E10-F07, RG-EVA-04, LLD N7-7) : il est figé, les verdicts deviennent possibles. Refus `contradictions_ouvertes`
 * tant qu'une contradiction n'a pas d'issue. Un graphe vide est permis (évaluation par entretien).
 */
export const validerGraphe =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'validerGraphe', entree.id, (e, par, le) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      const fige = refusSiGrapheValide(e)
      if (!fige.ok) return fige
      if (contradictionsOuvertes(e.graphe).length > 0) return err(validation('graphe.contradictions', 'contradictions_ouvertes'))
      return ok({ grapheValideLe: le, grapheValidePar: par })
    })
