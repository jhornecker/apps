import { AppId, applicationEvaluee, CompteursEvaluation, compteursEvaluation, DateIso, err, EvaId, noteDesVerdicts, NoteSurCinq, numeroEvaluation, ok, StatutEvaluation, type Evaluation, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { EtapeEvaluation, etapeEvaluation } from './lire-evaluation.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'

export const ResumeEvaluation = z.strictObject({
  id: EvaId,
  titre: z.string(),
  statut: StatutEvaluation,
  /** Étape (graphe à valider, verdicts, validée) : l'état affiché dans l'onglet. */
  etape: EtapeEvaluation,
  creeLe: DateIso,
  grapheValideLe: DateIso.nullable(),
  valideeLe: DateIso.nullable(),
  compteurs: CompteursEvaluation,
  /** Auteur (UX-E10-F11, RG-VEV-01). */
  creePar: z.string(),
  /** Note du niveau 3 d'une évaluation validée (conforme 5, écart 1), `null` sinon. */
  note: NoteSurCinq.nullable(),
})
export type ResumeEvaluation = z.infer<typeof ResumeEvaluation>

/** Ordre : la plus récente d'abord (date de validation, sinon de création), puis numéro d'ID décroissant (`EVA-1000` avant `EVA-999`). */
const recente = (e: Evaluation): string => e.valideeLe ?? e.creeLe

/** Évaluations d'une application, les plus récentes d'abord (sans contrôle d'accès : l'appelant l'a fait). */
const evaluationsDe = async (deps: DepsRequete, application: string): Promise<Result<ResumeEvaluation[], ErreurCommande>> => {
  const id = AppId.safeParse(application)
  if (!id.success) return err({ code: 'validation', chemin: 'application', detail: 'id_invalide' })
  const app = await deps.index.lire(id.data)
  if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: application })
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
      .map((e) => ({
        id: e.id, titre: e.titre, statut: e.statut, etape: etapeEvaluation(e), creeLe: e.creeLe, grapheValideLe: e.grapheValideLe, valideeLe: e.valideeLe, compteurs: compteursEvaluation(e, actives),
        creePar: e.creePar, note: noteDesVerdicts(e)?.note ?? null,
      })),
  )
}

/** Évaluations d'une application (UX-E10-F07, LLD N7-2) : liens `porte_sur` entrants, statut, dates, compteurs. Tout rôle reconnu. */
export const listerEvaluations =
  (deps: DepsRequete) =>
  async (entree: { application: string }): Promise<Result<ResumeEvaluation[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerEvaluations', entree.application)
    if (!acces.ok) return acces
    return evaluationsDe(deps, entree.application)
  }

/** Onglet « Évaluations » de la fiche application (UX-E10-F11, RG-VEV-01) : la liste datée et le geste « Nouvelle évaluation ». */
export const OngletEvaluations = z.strictObject({ evaluations: z.array(ResumeEvaluation), gestes: z.strictObject({ lancer: Geste }) })
export type OngletEvaluations = z.infer<typeof OngletEvaluations>

export const lireOngletEvaluations =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<OngletEvaluations, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireOngletEvaluations', entree.id)
    if (!acces.ok) return acces
    const liste = await evaluationsDe(deps, entree.id)
    return liste.ok ? ok({ evaluations: liste.valeur, gestes: { lancer: geste(acces.valeur, 'lancerEvaluation') } }) : liste
  }
