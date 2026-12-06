import {
  AppId, applicationEvaluee, CompteursEvaluation, compteursEvaluation, contradictionsOuvertes, DecisionId, disposer, Disposition, echangesEnQuestion, err, EvaId,
  Evaluation, FamilleRegle, NiveauRegle, objetVisible, ok, RegId, schemasEvaluation, StatutDecision, Verdict, VerdictRegle, VerificationRegle, verdictEffectif,
  type Regle, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export const EtapeEvaluation = z.enum(['graphe', 'verdicts', 'validee'])
export type EtapeEvaluation = z.infer<typeof EtapeEvaluation>

export const RegleEvaluee = z.strictObject({
  id: RegId,
  titre: z.string(),
  niveau: NiveauRegle,
  /** Vérification de la règle (lue, jamais copiée dans le verdict). */
  verification: VerificationRegle,
  critere: z.string(),
  verdict: Verdict.nullable(),
  /** Statut qui compte (échange en question → `a_confirmer`), `null` sans verdict. */
  effectif: VerdictRegle.nullable(),
})
export type RegleEvaluee = z.infer<typeof RegleEvaluee>

export const LectureEvaluation = z.strictObject({
  evaluation: Evaluation,
  application: z.strictObject({ id: AppId, titre: z.string() }).nullable(),
  etape: EtapeEvaluation,
  /** Aperçus C1 et C2 du graphe (géométrie unique de `disposer`), `null` si le graphe ne les permet pas. */
  schemas: z.strictObject({ c1: Disposition.nullable(), c2: Disposition.nullable() }),
  familles: z.array(z.strictObject({ famille: FamilleRegle, regles: z.array(RegleEvaluee) })),
  compteurs: CompteursEvaluation,
  contradictionsOuvertes: z.array(z.string()),
  echangesEnQuestion: z.array(z.string()),
  /** ADR des points à trancher qui cite l'évaluation (lien `cite`), ou `null`. */
  decision: z.strictObject({ id: DecisionId, titre: z.string(), statut: StatutDecision }).nullable(),
})
export type LectureEvaluation = z.infer<typeof LectureEvaluation>

/** Étape de l'évaluation : graphe à valider, verdicts, validée. */
export const etapeEvaluation = (e: Pick<Evaluation, 'statut' | 'grapheValideLe'>): EtapeEvaluation =>
  e.statut === 'validee' ? 'validee' : e.grapheValideLe === null ? 'graphe' : 'verdicts'

/**
 * Une évaluation d'architecture (UX-E10-F07, RG-EVA-05, 06, 11) : application, étape, aperçus C1 / C2, règles par famille avec verdict et
 * statut effectif (toutes les règles actives, plus celles qui ont un verdict : LLD N7-9), compteurs, contradictions ouvertes, échanges
 * en question, ADR qui la cite. Tout rôle reconnu.
 */
export const lireEvaluation =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<LectureEvaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEvaluation', entree.id)
    if (!acces.ok) return acces
    const id = EvaId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const evaluation = await deps.index.lire(id.data)
    if (evaluation?.type !== 'evaluation') return err({ code: 'objet_introuvable', id: entree.id })
    const appId = applicationEvaluee(evaluation)
    const app = appId === null ? undefined : await deps.index.lire(appId)
    const application = app?.type === 'application' ? { id: app.id, titre: app.titre } : null
    const regles = await tous(deps.index, 'regle')
    const verdicts = new Map(evaluation.verdicts.map((v) => [v.regle as string, v]))
    const actives = regles.filter((r) => r.statut === 'active')
    const prises: Regle[] = regles.filter((r) => r.statut === 'active' || verdicts.has(r.id)).toSorted((a, b) => a.id.localeCompare(b.id))
    const enQuestion = echangesEnQuestion(evaluation.graphe)
    const familles = FamilleRegle.options.flatMap((famille) => {
      const liste = prises.filter((r) => r.famille === famille).map((r) => {
        const verdict = verdicts.get(r.id) ?? null
        return { id: r.id, titre: r.titre, niveau: r.niveau, verification: r.verification, critere: r.critere, verdict, effectif: verdict === null ? null : verdictEffectif(verdict, enQuestion) }
      })
      return liste.length === 0 ? [] : [{ famille, regles: liste }]
    })
    const contenus = schemasEvaluation(evaluation.graphe, application ?? { id: appId ?? '', titre: evaluation.titre })
    const extensions = extensionsActives(deps)
    let decision: LectureEvaluation['decision'] = null
    for (const l of await deps.index.liensEntrants(evaluation.id)) {
      if (l.lien.type !== 'cite' || l.sourceType !== 'decision') continue
      const d = await deps.index.lire(l.source)
      if (d?.type === 'decision' && objetVisible(d as { type: string; typeDecision?: string; typeInstance?: string }, extensions)) decision = { id: d.id, titre: d.titre, statut: d.statut }
    }
    return ok({
      evaluation,
      application,
      etape: etapeEvaluation(evaluation),
      schemas: {
        c1: contenus.c1 === null ? null : disposer({ niveau: 'c1', ...contenus.c1 }),
        c2: contenus.c2 === null ? null : disposer({ niveau: 'c2', ...contenus.c2 }),
      },
      familles,
      compteurs: compteursEvaluation(evaluation, actives),
      contradictionsOuvertes: contradictionsOuvertes(evaluation.graphe),
      echangesEnQuestion: enQuestion,
      decision,
    })
  }
