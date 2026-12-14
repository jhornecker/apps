import { z } from 'zod'
import { DecisionId, InstanceId, IniId } from '../id.ts'
import { ArbitrageBudgetaire } from '../budget-snapshots.ts'
import { IssueDecision } from '../liens.ts'
import { CodeParametre } from '../portefeuilles.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne, PersonneDesignee } from './commun.ts'
import { TypeInstance } from './instance.ts'

/**
 * Types de décision du registre (spec-roadmap › Registre des décisions et instances). Le champ s'appelle `typeDecision` : `type`
 * est le discriminant de l'union des objets (ADR projet « ID, statuts et séances »). `adr` n'existe qu'avec l'extension Architecture.
 */
export const TypeDecision = z.enum(['arbitrage', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire'])
export type TypeDecision = z.infer<typeof TypeDecision>

/** Cycle : brouillon → soumise → acceptee | rejetee ; remplacee ; `depreciee` est héritée du MVP (ADR projet). */
export const StatutDecision = z.enum(['brouillon', 'soumise', 'acceptee', 'rejetee', 'remplacee', 'depreciee'])
export type StatutDecision = z.infer<typeof StatutDecision>

/** Plafond d'un motif ou d'un libellé de tâche, en caractères. */
export const MOTIF_MAX = 4000

/**
 * Trace d'un changement d'état ou d'une décision : qui, quand, de quel statut à quel statut, dans quelle séance
 * (`null` : **hors séance**), avec le **motif**. Ajoutée à chaque transition, jamais modifiée ni retirée.
 */
export const EvenementDecision = z.strictObject({
  date: DateIso,
  auteur: Personne,
  /** `issue` : décision (en séance ou hors séance) ; `transition` : changement d'état sans décision (soumission, retour en brouillon, dépréciation, remplacement). */
  nature: z.enum(['issue', 'transition']),
  issue: IssueDecision.nullable().default(null),
  de: StatutDecision,
  vers: StatutDecision,
  /** Séance (instance) concernée ; le champ garde son nom du MVP (`revue`). */
  revue: InstanceId.nullable().default(null),
  motif: z.string().trim().max(MOTIF_MAX).default(''),
})
export type EvenementDecision = z.infer<typeof EvenementDecision>

export const StatutTache = z.enum(['todo', 'abandonnee', 'done'])
export type StatutTache = z.infer<typeof StatutTache>

/**
 * Tâche d'instruction complémentaire : posée quand une décision est reportée ou qu'un complément est demandé, ou à tout moment
 * (hors séance). Identifiée dans la décision (`T-01`…) et rattachée à son origine : la séance et l'issue qui l'ont fait naître,
 * ou rien (`revue: null` : hors séance). Une tâche abandonnée dit pourquoi ; on ne supprime pas, on abandonne.
 */
export const TacheDecision = z.strictObject({
  id: z.string().regex(/^T-\d{2,}$/),
  libelle: z.string().trim().min(1).max(MOTIF_MAX),
  responsable: PersonneDesignee,
  echeance: DateIso,
  statut: StatutTache.default('todo'),
  revue: InstanceId.nullable().default(null),
  issue: IssueDecision.nullable().default(null),
  creeLe: DateIso,
  creePar: Personne,
  clotureLe: DateIso.nullable().default(null),
  cloturePar: Personne.nullable().default(null),
  /** Motif d'abandon (obligatoire pour abandonner). */
  motif: z.string().trim().max(MOTIF_MAX).default(''),
})
export type TacheDecision = z.infer<typeof TacheDecision>

/** Nature de l'écart qui a fait proposer un arbitrage (L4-E07-F02). */
export const NatureEcart = z.enum(['dependance_non_tenue', 'adherence_conflit'])
export type NatureEcart = z.infer<typeof NatureEcart>

/** Options d'arbitrage, **calculées par du code** (`optionsArbitrage`), jamais par l'IA. */
export const CodeOptionArbitrage = z.enum(['decaler', 'avancer', 'decouper', 'abandonner', 'assumer'])
export type CodeOptionArbitrage = z.infer<typeof CodeOptionArbitrage>

export const OptionArbitrage = z.strictObject({
  code: CodeOptionArbitrage,
  /** Initiative concernée (nulle pour « assumer », qui accepte l'écart). */
  initiative: IniId.nullable().default(null),
  /** Durée du décalage, en jours, quand l'écart est connu. */
  jours: z.number().int().min(1).nullable().default(null),
})
export type OptionArbitrage = z.infer<typeof OptionArbitrage>

/** Contexte d'un arbitrage proposé depuis une alerte : nature, écart, options calculées. */
export const ContexteArbitrage = z.strictObject({
  nature: NatureEcart,
  ecartJours: z.number().int().min(1).nullable().default(null),
  options: z.array(OptionArbitrage).default([]),
})
export type ContexteArbitrage = z.infer<typeof ContexteArbitrage>

export const Decision = z.strictObject({
  id: DecisionId,
  type: z.literal('decision'),
  typeDecision: TypeDecision,
  statut: StatutDecision,
  /** Personne désignée : texte libre ou référence d'annuaire (TECH-E02-F09). */
  decideur: PersonneDesignee,
  /** Instance qui prend la décision ; nul : l'instance par défaut du type de décision (`instanceParDefaut`). */
  typeInstance: TypeInstance.nullable().default(null),
  /** Portefeuille concerné (code paramétré, jamais refusé : un code inconnu est signalé). */
  portefeuille: CodeParametre.nullable().default(null),
  dateDecision: DateIso.nullable().default(null),
  /** `assistant` si le brouillon vient de l'IA ; la trace du modèle et du prompt est dans l'historique. */
  generePar: z.literal('assistant').nullable().default(null),
  validePar: Personne.nullable().default(null),
  /** Traçabilité : chaque issue et chaque transition, avec son motif, sa séance (ou hors séance) et son auteur. */
  trace: z.array(EvenementDecision).default([]),
  /** Tâches d'instruction complémentaire (todo, abandonnée, done). */
  taches: z.array(TacheDecision).default([]),
  /** Écart et options calculées d'un arbitrage proposé depuis une alerte (nul sinon). */
  arbitrage: ContexteArbitrage.nullable().default(null),
  /** Différentiel d'un snapshot acté (type `arbitrage_budgetaire` seulement, RG-SNP-09) ; nul sinon, omis du fichier (UX-E04-F04). */
  arbitrageBudgetaire: ArbitrageBudgetaire.nullable().default(null),
  ...champsCommuns,
}).superRefine((d, ctx) => {
  if ((d.arbitrageBudgetaire !== null) !== (d.typeDecision === 'arbitrage_budgetaire')) ctx.addIssue({ code: 'custom', path: ['arbitrageBudgetaire'], message: 'arbitrage_budgetaire_incoherent' })
})
export type Decision = z.infer<typeof Decision>
