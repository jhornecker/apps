import { err, ok, type GrapheEvaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Applications citées par le graphe : chacune doit exister (aucun lien, mais une référence vérifiée). */
export const applicationsConnues = async (deps: DepsEcriture, graphe: GrapheEvaluation): Promise<Result<null, ErreurCommande>> => {
  for (const [i, e] of graphe.elements.entries()) {
    if (e.application === null) continue
    const lu = await deps.depot.lire(e.application)
    if (!lu.ok || lu.valeur.type !== 'application') return err(validation(`graphe.elements.${i}.application`, 'objet_introuvable'))
  }
  return ok(null)
}
