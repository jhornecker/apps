import { err, IssueDecision, IssuePorte, ok, refusAcceptationPorte, type ObjetId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'

/**
 * Gestes de l'écran de décision (`deciderAdr`, en séance ou depuis la fiche ; UX-E08-F02, RG-VPB-06) : une entrée par issue, permise ou
 * refusée avec sa raison. Accepter une décision de porte qui fait franchir la porte B à une initiative sans valeur déclarée est annoncé
 * refusé (`valeur_non_declaree`) ; les autres issues restent permises. Le use case revalide.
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
    const lien = decision.typeDecision === 'porte' ? decision.liens.find((l) => l.type === 'franchit') : undefined
    const cible = lien?.type === 'franchit' ? await deps.index.lire(lien.cible) : undefined
    const issue = lien?.type === 'franchit' && lien.issue !== null ? IssuePorte.safeParse(lien.issue) : null
    const refus = lien?.type === 'franchit' && lien.porte !== undefined && cible?.type === 'initiative' ? refusAcceptationPorte({ porte: lien.porte, issue: issue?.success === true ? issue.data : null }, cible) : null
    return ok({
      issues: IssueDecision.options.map((issue) => ({ issue, geste: issue === 'accepte' && refus !== null && role.permis ? { permis: false, raison: refus } : role })),
    })
  }
