import { err, IssueDecision, ok, type ObjetId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'

/**
 * Gestes de l'écran de décision (`deciderAdr`, en séance ou depuis la fiche ; UX-E08-F02, RG-VPB-06) : une entrée par issue, permise ou
 * refusée avec sa raison. Le contrôle de la valeur non déclarée de la porte B (RG-VPB-06)
 * se fait désormais à `rendreDecisionRevue` (la décision d'une revue ne s'accepte plus ici) ; les gestes suivent donc le seul rôle. Le use case revalide.
 */
export const GestesDecision = z.strictObject({ issues: z.array(z.strictObject({ issue: IssueDecision, geste: Geste })) })
export type GestesDecision = z.infer<typeof GestesDecision>

export const lireGestesDecision =
  (deps: DepsRequete) =>
  async (entree: { id: ObjetId }): Promise<Result<GestesDecision, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireGestesDecision', entree.id)
    if (!acces.ok) return acces
    const decision = await deps.index.lire(entree.id)
    if (decision?.type !== 'decision') return err({ code: 'objet_introuvable', id: entree.id })
    const role = geste(acces.valeur, 'deciderAdr')
    return ok({
      issues: IssueDecision.options.map((issue) => ({ issue, geste: role })),
    })
  }
