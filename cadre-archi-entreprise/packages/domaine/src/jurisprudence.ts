import { z } from 'zod'
import { DecisionId, IniId, ObjetId, RegId } from './id.ts'
import { StatutDecision } from './objets/decision.ts'
import { DateIso } from './temps.ts'

/** Plafonds d'une réponse de jurisprudence. */
export const MAX_DECISIONS_REGLE = 50
export const MAX_COMPARABLES = 10
export const MAX_REGLES_JURISPRUDENCE = 20
export const MAX_COMPARABLES_PROPOSES = 5

/** Statuts d'un ADR qui compte comme décision rendue (ni brouillon ni soumise). */
export const STATUTS_DECISION = ['acceptee', 'rejetee', 'remplacee', 'depreciee'] as const

export const RelationJurisprudence = z.enum(['cree', 'modifie', 'accepte_ecart', 'applique'])
export type RelationJurisprudence = z.infer<typeof RelationJurisprudence>

export const DecisionJurisprudence = z.strictObject({
  adr: DecisionId,
  titre: z.string(),
  statut: StatutDecision,
  dateDecision: DateIso.nullable(),
  relation: RelationJurisprudence,
  initiative: IniId.nullable(),
  evaluation: z.enum(['conforme', 'ecart', 'a_confirmer']).nullable(),
})
export type DecisionJurisprudence = z.infer<typeof DecisionJurisprudence>

export const GroupeRegle = z.strictObject({
  regle: RegId,
  titre: z.string(),
  decisions: z.array(DecisionJurisprudence).max(MAX_DECISIONS_REGLE),
  total: z.number().int().min(0),
})
export type GroupeRegle = z.infer<typeof GroupeRegle>

export const RaisonComparable = z.strictObject({
  code: z.enum(['regle_ecart', 'application', 'gap', 'categorie']),
  ref: z.string(),
})
export type RaisonComparable = z.infer<typeof RaisonComparable>

export const DecisionComparable = z.strictObject({
  adr: DecisionId,
  titre: z.string(),
  statut: StatutDecision,
  dateDecision: DateIso.nullable(),
  initiative: IniId.nullable(),
  score: z.number().int().min(0),
  raisons: z.array(RaisonComparable),
})
export type DecisionComparable = z.infer<typeof DecisionComparable>

export const Jurisprudence = z.strictObject({
  cible: z.strictObject({ type: z.enum(['regle', 'decision', 'initiative']), id: ObjetId }),
  regles: z.array(GroupeRegle).max(MAX_REGLES_JURISPRUDENCE),
  comparables: z.array(DecisionComparable).max(MAX_COMPARABLES),
})
export type Jurisprudence = z.infer<typeof Jurisprudence>

export const ComparablesProposes = z.strictObject({
  degrade: z.boolean(),
  propositions: z.array(z.strictObject({
    adr: DecisionId,
    titre: z.string(),
    statut: StatutDecision,
    dateDecision: DateIso.nullable(),
    motif: z.string(),
  })).max(MAX_COMPARABLES_PROPOSES),
})
export type ComparablesProposes = z.infer<typeof ComparablesProposes>
