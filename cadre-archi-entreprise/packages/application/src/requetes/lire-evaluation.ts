import {
  AppId, applicationEvaluee, ComptesFamille, comptesParFamille, CompteursEvaluation, compteursEvaluation, contradictionsOuvertes, DecisionId, disposer, Disposition, echangesEnQuestion, err, EvaId,
  DateIso, Evaluation, FamilleRegle, NiveauRegle, objetVisible, ok, RegId, schemasEvaluation, SourceProposition, StatutDecision, Verdict, VerdictPropose, VerdictRegle, VerificationRegle, verdictEffectif,
  type Regle, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { nomsDes, SortieNoms } from './noms.ts'
import { CreationsEvaluation, creationsEvaluation, GestesEvaluation, gestesEvaluation, SourcesEvaluation, sourcesEvaluation, TraitLien, traitsLiens } from './evaluation-ecran.ts'
import { NoteArchitectureApplication, noteArchitectureDe } from './lire-note-architecture.ts'
import { technologiesDe } from './notation.ts'
import { PropositionEcran, propositionsEcran } from './propositions-notation.ts'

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
  /** Écart effectif sans NC : « Créer la NC » (UX-E10-F11) ; le geste `creerNc` dit s'il est permis. */
  ncACreer: z.boolean(),
  /** Verdict proposé par l'assistant, en attente, pour une règle sans verdict (UX-E10-F13) ; `null` sinon. */
  proposition: VerdictPropose.nullable(),
  /** Statut montré, compté et filtré : l'effectif, sinon celui proposé par l'assistant (audit M5b) ; `null` : non évaluée. */
  affiche: VerdictRegle.nullable(),
  /** Descripteur de la source de la preuve montrée (verdict, sinon proposition), posé par le code (audit M5a) ; `null` sinon. */
  preuveSource: SourceProposition.nullable(),
})
export type RegleEvaluee = z.infer<typeof RegleEvaluee>

export const LectureEvaluation = z.strictObject({
  evaluation: Evaluation,
  /** Noms (et directions) de ceux qui ont validé le graphe et l'évaluation ; un identifiant inconnu est absent. */
  noms: SortieNoms,
  application: z.strictObject({ id: AppId, titre: z.string() }).nullable(),
  /** Note d'architecture de l'application (page 2), `null` sans application ; le geste `noterArchitecture` dit si elle se change. */
  architecture: NoteArchitectureApplication.nullable(),
  /** Applications du référentiel citées par les éléments du graphe (colonne « Dans le référentiel »), avec leur titre. */
  applicationsDuGraphe: z.array(z.strictObject({ id: AppId, titre: z.string() })),
  sources: SourcesEvaluation,
  etape: EtapeEvaluation,
  /** Aperçus C1 et C2 du graphe (géométrie unique de `disposer`), `null` si le graphe ne les permet pas. */
  schemas: z.strictObject({ c1: Disposition.nullable(), c2: Disposition.nullable() }),
  /** Mode d'échange et « en question » de chaque lien des aperçus, dans l'ordre de leurs liens (UX-E10-F11). */
  traits: z.strictObject({ c1: z.array(TraitLien).nullable(), c2: z.array(TraitLien).nullable() }),
  familles: z.array(z.strictObject({ famille: FamilleRegle, regles: z.array(RegleEvaluee) })),
  compteurs: CompteursEvaluation,
  /** Compteurs de l'écran : verdicts proposés en attente comptés à leur statut proposé, et leur nombre (`proposes`) (audit M5b). */
  compteursAffiches: CompteursEvaluation.extend({ proposes: z.number().int() }),
  /** Rappel par famille des verdicts de cette évaluation (colonne « Règle par règle (si faite) », maquette 04). */
  comptesParFamille: z.array(ComptesFamille),
  contradictionsOuvertes: z.array(z.string()),
  echangesEnQuestion: z.array(z.string()),
  /** ADR des points à trancher qui cite l'évaluation (lien `cite`), ou `null`. */
  decision: z.strictObject({ id: DecisionId, titre: z.string(), statut: StatutDecision }).nullable(),
  /** Écran (UX-E10-F11) : gestes permis ou refusés avec leur raison, créations à faire. */
  gestes: GestesEvaluation,
  creations: CreationsEvaluation,
  /** Dernière demande de verdicts à l'assistant : date et verdicts en attente (« Tout retenir (n) »), `null` sans demande. */
  propositions: z.strictObject({ demandeeLe: DateIso, enAttente: z.number().int() }).nullable(),
  /** Note d'architecture proposée par l'assistant pour l'application (F12, RG-IAE-07), en attente ; `null` sinon. */
  propositionArchitecture: PropositionEcran.nullable(),
})
export type LectureEvaluation = z.infer<typeof LectureEvaluation>

/** Étape de l'évaluation : graphe à valider, verdicts, validée. */
export const etapeEvaluation = (e: Pick<Evaluation, 'statut' | 'grapheValideLe'>): EtapeEvaluation =>
  e.statut === 'validee' ? 'validee' : e.grapheValideLe === null ? 'graphe' : 'verdicts'

type DepsLecture = DepsRequete & { assistant?: { readonly actif: boolean } | undefined }

const applicationsDuGrapheDe = async (deps: DepsLecture, evaluation: Evaluation): Promise<LectureEvaluation['applicationsDuGraphe']> => {
  const liste: LectureEvaluation['applicationsDuGraphe'] = []
  for (const a of new Set(evaluation.graphe.elements.flatMap((e) => (e.application === null ? [] : [e.application])))) {
    const o = await deps.index.lire(a)
    if (o?.type === 'application') liste.push({ id: o.id, titre: o.titre })
  }
  return liste
}

const famillesDe = (
  prises: readonly Regle[],
  verdicts: ReadonlyMap<string, Evaluation['verdicts'][number]>,
  proposees: ReadonlyMap<string, VerdictPropose>,
  enQuestion: ReturnType<typeof echangesEnQuestion>,
  sourceDe: (nom: string | undefined) => SourceProposition | null,
): LectureEvaluation['familles'] =>
  FamilleRegle.options.flatMap((famille) => {
    const liste = prises.filter((r) => r.famille === famille).map((r) => {
      const verdict = verdicts.get(r.id) ?? null
      const effectif = verdict === null ? null : verdictEffectif(verdict, enQuestion)
      const proposition = verdict === null ? proposees.get(r.id) ?? null : null
      return {
        id: r.id, titre: r.titre, niveau: r.niveau, verification: r.verification, critere: r.critere, verdict, effectif, ncACreer: effectif === 'ecart' && verdict?.nc === null, proposition,
        affiche: effectif ?? proposition?.statut ?? null, preuveSource: sourceDe((verdict?.preuve ?? proposition?.preuve)?.source),
      }
    })
    return liste.length === 0 ? [] : [{ famille, regles: liste }]
  })

/** ADR de décision qui cite l'évaluation (lien `cite`) et indication qu'un ADR existe, même masqué par les extensions. */
const decisionCitant = async (
  deps: DepsLecture,
  id: Evaluation['id'],
  extensions: ReturnType<typeof extensionsActives>,
): Promise<{ decision: LectureEvaluation['decision']; adrRedige: boolean }> => {
  let decision: LectureEvaluation['decision'] = null
  let adrRedige = false
  for (const l of await deps.index.liensEntrants(id)) {
    if (l.lien.type !== 'cite' || l.sourceType !== 'decision') continue
    const d = await deps.index.lire(l.source)
    if (d?.type !== 'decision') continue
    adrRedige = true
    if (objetVisible(d as { type: string; typeDecision?: string; typeInstance?: string }, extensions)) decision = { id: d.id, titre: d.titre, statut: d.statut }
  }
  return { decision, adrRedige }
}

/**
 * Une évaluation d'architecture (UX-E10-F07, RG-EVA-05, 06, 11) : application, étape, aperçus C1 / C2, règles par famille avec verdict et
 * statut effectif (toutes les règles actives, plus celles qui ont un verdict : LLD N7-9), compteurs, contradictions ouvertes, échanges
 * en question, ADR qui la cite. Tout rôle reconnu.
 */
export const lireEvaluation =
  (deps: DepsRequete & { assistant?: { readonly actif: boolean } | undefined }) =>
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
    const [regles, evaluations] = await Promise.all([tous(deps.index, 'regle'), tous(deps.index, 'evaluation')])
    const applicationsDuGraphe = await applicationsDuGrapheDe(deps, evaluation)
    const verdicts = new Map(evaluation.verdicts.map((v) => [v.regle as string, v]))
    const actives = regles.filter((r) => r.statut === 'active')
    const prises: Regle[] = regles.filter((r) => r.statut === 'active' || verdicts.has(r.id)).toSorted((a, b) => a.id.localeCompare(b.id))
    const enQuestion = echangesEnQuestion(evaluation.graphe)
    const sourcesPreuve = evaluation.propositionsVerdicts?.sources ?? []
    const sourceDe = (nom: string | undefined): SourceProposition | null => (nom === undefined ? null : sourcesPreuve.find((x) => x.nom === nom) ?? null)
    const proposees = new Map((evaluation.propositionsVerdicts?.propositions ?? []).filter((p) => p.etat === 'propose').map((p) => [p.regle as string, p]))
    const familles = famillesDe(prises, verdicts, proposees, enQuestion, sourceDe)
    const contenus = schemasEvaluation(evaluation.graphe, application ?? { id: appId ?? '', titre: evaluation.titre })
    const extensions = extensionsActives(deps)
    const { decision, adrRedige } = await decisionCitant(deps, evaluation.id, extensions)
    const seances = await tous(deps.index, 'instance', 'planifiee')
    const compteurs = compteursEvaluation(evaluation, actives)
    const enAttente = familles.flatMap((f) => f.regles).flatMap((r) => (r.proposition === null ? [] : [r.proposition.statut]))
    const nb = (s: VerdictPropose['statut']): number => enAttente.filter((x) => x === s).length
    const c1 = contenus.c1 === null ? null : disposer({ niveau: 'c1', ...contenus.c1 })
    const c2 = contenus.c2 === null ? null : disposer({ niveau: 'c2', ...contenus.c2 })
    return ok({
      evaluation,
      noms: await nomsDes(deps, [evaluation.grapheValidePar, evaluation.valideePar]),
      application,
      architecture: app?.type === 'application' ? noteArchitectureDe(app, evaluations, regles) : null,
      applicationsDuGraphe,
      sources: sourcesEvaluation(evaluation, application !== null),
      etape: etapeEvaluation(evaluation),
      schemas: { c1, c2 },
      traits: { c1: traitsLiens(c1, evaluation, enQuestion), c2: traitsLiens(c2, evaluation, enQuestion) },
      familles,
      compteurs,
      compteursAffiches: {
        ...compteurs, conformes: compteurs.conformes + nb('conforme'), ecarts: compteurs.ecarts + nb('ecart'), aConfirmer: compteurs.aConfirmer + nb('a_confirmer'),
        nonEvaluees: compteurs.nonEvaluees - enAttente.length, proposes: enAttente.length,
      },
      comptesParFamille: comptesParFamille(evaluation, regles),
      contradictionsOuvertes: contradictionsOuvertes(evaluation.graphe),
      echangesEnQuestion: enQuestion,
      decision,
      gestes: gestesEvaluation(acces.valeur, evaluation, extensions, adrRedige, deps.assistant),
      creations: creationsEvaluation(evaluation, seances, deps.horloge.aujourdhui(), extensions),
      propositions: evaluation.propositionsVerdicts === null ? null : {
        demandeeLe: evaluation.propositionsVerdicts.demandeeLe, enAttente: enAttente.length,
      },
      propositionArchitecture: app?.type === 'application' && evaluation.statut === 'brouillon'
        ? propositionsEcran(app, { technologies: await technologiesDe(app, async (i) => deps.index.lire(i)), evaluations, aujourdhui: deps.horloge.aujourdhui() })
          ?.liste.find((p) => p.critere === 'architecture' && p.etat === 'propose') ?? null
        : null,
    })
  }
