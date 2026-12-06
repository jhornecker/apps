import { AppId, applicationEvaluee, CompteursEvaluation, compteursEvaluation, DateIso, err, EvaId, numeroEvaluation, ok, StatutEvaluation, type Evaluation, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export const ResumeEvaluation = z.strictObject({
  id: EvaId,
  titre: z.string(),
  statut: StatutEvaluation,
  creeLe: DateIso,
  grapheValideLe: DateIso.nullable(),
  valideeLe: DateIso.nullable(),
  compteurs: CompteursEvaluation,
})
export type ResumeEvaluation = z.infer<typeof ResumeEvaluation>

/** Ordre : la plus récente d'abord (date de validation, sinon de création), puis numéro d'ID décroissant (`EVA-1000` avant `EVA-999`). */
const recente = (e: Evaluation): string => e.valideeLe ?? e.creeLe

/** Évaluations d'une application (UX-E10-F07, LLD N7-2) : liens `porte_sur` entrants, statut, dates, compteurs. Tout rôle reconnu. */
export const listerEvaluations =
  (deps: DepsRequete) =>
  async (entree: { application: string }): Promise<Result<ResumeEvaluation[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerEvaluations', entree.application)
    if (!acces.ok) return acces
    const id = AppId.safeParse(entree.application)
    if (!id.success) return err({ code: 'validation', chemin: 'application', detail: 'id_invalide' })
    const app = await deps.index.lire(id.data)
    if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: entree.application })
    const actives = (await tous(deps.index, 'regle')).filter((r) => r.statut === 'active')
    const evaluations: Evaluation[] = []
    for (const l of await deps.index.liensEntrants(id.data)) {
      if (l.lien.type !== 'porte_sur' || l.sourceType !== 'evaluation') continue
      const e = await deps.index.lire(l.source)
      if (e?.type === 'evaluation' && applicationEvaluee(e) === id.data) evaluations.push(e)
    }
    return ok(
      evaluations
        .toSorted((a, b) => recente(b).localeCompare(recente(a)) || numeroEvaluation(b.id) - numeroEvaluation(a.id))
        .map((e) => ({ id: e.id, titre: e.titre, statut: e.statut, creeLe: e.creeLe, grapheValideLe: e.grapheValideLe, valideeLe: e.valideeLe, compteurs: compteursEvaluation(e, actives) })),
    )
  }
