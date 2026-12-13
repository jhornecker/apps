import { libelleRelationEchange, ModeEchange, type Disposition, type GrapheEvaluation } from '@cadre/domaine'
import { z } from 'zod'

/** Trait d'un lien des aperçus C1 / C2 (RG-VEV-03 ; « étendu aux modes d'échange ») : le mode de l'échange et s'il est laissé en question. */
export const TraitLien = z.strictObject({ mode: ModeEchange.nullable(), enQuestion: z.boolean() })
export type TraitLien = z.infer<typeof TraitLien>

/**
 * Traits des liens d'une disposition, dans l'ordre de ses liens : chaque lien est rapproché des échanges du graphe dont il est la projection
 * (C2 : mêmes extrémités ; C1 : conteneurs projetés sur le système étudié), et du même libellé. Premier échange trouvé : son mode.
 */
export const traitsLiens = (disposition: Disposition | null, evaluation: { readonly graphe: Pick<GrapheEvaluation, 'elements' | 'echanges' | 'contradictions'> }, enQuestion: readonly string[]): TraitLien[] | null => {
  if (disposition === null) return null
  const systeme = disposition.noeuds.find((n) => n.type === 'systeme')?.cle ?? null
  const conteneurs = new Set(evaluation.graphe.elements.filter((e) => e.type === 'conteneur').map((e) => e.cle))
  const projete = (cle: string): string => (systeme !== null && conteneurs.has(cle) ? systeme : cle)
  return disposition.liens.map((l) => {
    const echanges = evaluation.graphe.echanges.filter((x) => projete(x.de) === l.de && projete(x.vers) === l.vers && libelleRelationEchange(x.libelle) === l.libelle)
    return { mode: echanges[0]?.mode ?? null, enQuestion: echanges.some((x) => enQuestion.includes(x.cle)) }
  })
}
