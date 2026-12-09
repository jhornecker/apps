import { err, GrapheEvaluation, IssueContradiction, ok, type Evaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiGrapheValide, refusSiValidee } from './evaluation-commun.ts'

export type EntreeTrancherContradiction = {
  id: string
  cle: string
  /** Issue de la contradiction ; `null` la rouvre. */
  issue: string | null
  /** Rang de la version retenue (issue `retenue`). */
  retenue?: number | null | undefined
  /** Question pour la prochaine revue (issue `question`). */
  question?: string | null | undefined
}

/**
 * Tranche une contradiction entre sources (UX-E10-F07, RG-EVA-03, LLD N7-6) : version retenue, ignorée ou laissée en question.
 * Corriger le graphe selon la version retenue reste un geste de l'architecte (`modifierGraphe`).
 */
export const trancherContradiction =
  (deps: DepsEcriture) =>
  async (entree: EntreeTrancherContradiction): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'trancherContradiction', entree.id, (e) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      const fige = refusSiGrapheValide(e)
      if (!fige.ok) return fige
      const issue = entree.issue === null ? null : IssueContradiction.safeParse(entree.issue)
      if (issue !== null && !issue.success) return err(validation('issue', 'valeur_invalide'))
      const rang = e.graphe.contradictions.findIndex((c) => c.cle === entree.cle)
      const actuelle = e.graphe.contradictions[rang]
      if (actuelle === undefined) return err(validation('cle', 'relation_inconnue'))
      const question = typeof entree.question === 'string' && entree.question.trim() !== '' ? entree.question.trim() : null
      const tranchee = { ...actuelle, issue: issue?.data ?? null, retenue: entree.retenue ?? null, question }
      const contradictions = e.graphe.contradictions.map((c, i) => (i === rang ? tranchee : c))
      const lu = GrapheEvaluation.safeParse({ ...e.graphe, contradictions })
      if (!lu.success) return err(validation(['graphe', ...(lu.error.issues[0]?.path ?? [])].join('.'), lu.error.issues[0]?.message ?? 'invalide'))
      return ok(JSON.stringify(lu.data) === JSON.stringify(e.graphe) ? null : { graphe: lu.data })
    })
