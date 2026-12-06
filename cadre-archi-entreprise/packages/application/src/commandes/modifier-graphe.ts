import { GrapheEvaluation, ok, err, type Evaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { applicationsConnues, modifierEvaluation, refusSiGrapheValide, refusSiValidee } from './evaluation-commun.ts'

export type EntreeModifierGraphe = { id: string; graphe: unknown }

/** Graphe lu et vérifié (schéma, applications citées), prêt à remplacer celui d'une évaluation brouillon au graphe non validé. */
export const grapheRemplacable = async (deps: DepsEcriture, e: Evaluation, brut: unknown): Promise<Result<Partial<Evaluation> | null, ErreurCommande>> => {
  const etat = refusSiValidee(e)
  if (!etat.ok) return etat
  const fige = refusSiGrapheValide(e)
  if (!fige.ok) return fige
  const lu = GrapheEvaluation.safeParse(brut)
  if (!lu.success) {
    const [p] = lu.error.issues
    return err(validation(['graphe', ...(p?.path ?? [])].join('.'), p?.message ?? 'invalide'))
  }
  const connues = await applicationsConnues(deps, lu.data)
  if (!connues.ok) return connues
  return JSON.stringify(lu.data) === JSON.stringify(e.graphe) ? ok(null) : ok({ graphe: lu.data })
}

/** Remplace le graphe d'une évaluation (UX-E10-F07, LLD N7-5) : saisie à la main, remplacement complet ; refus `graphe_valide`, `evaluation_validee`. */
export const modifierGraphe =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierGraphe): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'modifierGraphe', entree.id, (e) => grapheRemplacable(deps, e, entree.graphe))
