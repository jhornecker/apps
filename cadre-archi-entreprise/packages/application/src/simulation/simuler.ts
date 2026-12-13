import type { Result } from '@cadre/domaine'
import { composerUseCases } from '../composition.ts'
import type { DepsApplication } from '../deps-application.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { DepotSimulation, indexDeSimulation, type DifferenceObjet } from './depot-simulation.ts'

export type CasComposes = ReturnType<typeof composerUseCases>
export type ResultatSimulation = { readonly resultat: Result<unknown, ErreurCommande>; readonly differences: readonly DifferenceObjet[] }

/**
 * Joue une commande **à blanc** : les cas d'usage sont composés avec le dépôt de simulation et l'index de simulation, pour l'identité de la requête.
 * Rien n'est écrit dans le vrai dépôt ni dans le vrai index. N'est valable que pour une commande qui n'écrit que dans le dépôt d'objets
 * (ni notification, ni rendu, ni appel au modèle, ni fichier) : c'est au catalogue de le déclarer.
 */
export const simulerCommande = async (deps: DepsApplication, jouer: (cas: CasComposes) => Promise<Result<unknown, ErreurCommande>>): Promise<ResultatSimulation> => {
  const depot = new DepotSimulation(deps.depot)
  const cas = composerUseCases({ ...deps, depot, index: indexDeSimulation(deps.index) })
  const resultat = await jouer(cas)
  return { resultat, differences: resultat.ok ? await depot.differences() : [] }
}
