import { z } from 'zod'
import { DecisionId, InstanceId } from './id.ts'
import { IssueDecision } from './liens.ts'
import { DateIso } from './temps.ts'
import { Personne } from './objets/commun.ts'

/** Cycle d'une proposition de l'assistant : proposée, retenue ou écartée par l'architecte, puis appliquée. */
export const STATUTS_PROPOSITION = ['propose', 'retenue', 'ecartee', 'appliquee'] as const
export const StatutProposition = z.enum(STATUTS_PROPOSITION)
export type StatutProposition = z.infer<typeof StatutProposition>

export const MAX_EXTRAIT = 600
export const MAX_PROPOSITIONS = 100

/** Passage qui justifie une proposition : numéro du segment de la transcription et extrait (vérifié par le code : il figure dans ce segment). */
export const Citation = z.strictObject({ segment: z.number().int().min(1), extrait: z.string().trim().min(1).max(MAX_EXTRAIT) })
export type Citation = z.infer<typeof Citation>

export const TacheProposee = z.strictObject({
  libelle: z.string().trim().min(1).max(4000),
  responsable: Personne.max(200),
  echeance: DateIso,
})
export type TacheProposee = z.infer<typeof TacheProposee>

export const PropositionIssue = z.strictObject({
  adr: DecisionId,
  /** Issue proposée par l'assistant. */
  issue: IssueDecision,
  citation: Citation,
  /** Raisonnement du modèle : affiché pour aider la relecture, jamais écrit dans la trace de l'ADR. */
  motif: z.string().trim().max(1000),
  statut: StatutProposition.default('propose'),
  /** Issue retenue par l'architecte (la proposition, ou sa correction). */
  issueRetenue: IssueDecision.nullable().default(null),
  /** Tâches exigées pour un report ou un complément demandé. */
  taches: z.array(TacheProposee).max(5).default([]),
  /** Note de l'architecte, ajoutée au motif tracé dans l'ADR. */
  commentaire: z.string().trim().max(1000).default(''),
})
export type PropositionIssue = z.infer<typeof PropositionIssue>

export const PropositionAction = z.strictObject({
  libelle: z.string().trim().min(1).max(1000),
  /** Vide si la transcription ne le dit pas : l'architecte le renseigne en retenant. */
  responsable: z.string().trim().max(200),
  echeance: DateIso.nullable(),
  citation: Citation,
  statut: StatutProposition.default('propose'),
})
export type PropositionAction = z.infer<typeof PropositionAction>

/**
 * Brouillon de l'assistant pour une revue : issues proposées par ADR et actions extraites, avec modèle, version du prompt
 * et empreinte de la transcription analysée. Contrat de livrable (pièce jointe de la revue), pas un type d'objet.
 */
export const PropositionsRevue = z.strictObject({
  revue: InstanceId,
  origine: z.literal('assistant'),
  genereLe: DateIso,
  generePar: Personne,
  modele: z.string().max(200),
  versionPrompt: z.string().max(40),
  transcription: z.string().max(64),
  issues: z.array(PropositionIssue).max(MAX_PROPOSITIONS),
  actions: z.array(PropositionAction).max(MAX_PROPOSITIONS),
  /** UX-E32 : compte rendu proposé (markdown composé par le code, jamais par le modèle) ; écrit sur la séance seulement quand la personne le retient. */
  compteRendu: z.string().max(20_000).nullable().default(null),
})
export type PropositionsRevue = z.infer<typeof PropositionsRevue>
