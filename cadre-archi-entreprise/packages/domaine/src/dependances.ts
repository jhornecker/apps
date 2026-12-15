import { z } from 'zod'
import { DecisionId, IniId, LotIniId } from './id.ts'
import { DateIso } from './temps.ts'

/**
 * Dépendances déclarées (spec-roadmap › Dépendances déclarées ; ADR projet « dépendances »). Les attributs sont définis **une fois** :
 * l'initiative (lien `depend_de` de l'union `Lien`) et le lot (`LienLot`) les partagent.
 */
export const NATURES_DEPENDANCE = ['fin_debut', 'debut_debut', 'livrable'] as const
export const NatureDependance = z.enum(NATURES_DEPENDANCE)
export type NatureDependance = z.infer<typeof NatureDependance>

export const CRITICITES_DEPENDANCE = ['bloquante', 'souhaitable'] as const
export const CriticiteDependance = z.enum(CRITICITES_DEPENDANCE)
export type CriticiteDependance = z.infer<typeof CriticiteDependance>

/** Cible d'une dépendance : un lot, une initiative (équivaut à son dernier lot, RG-DEP-02) ou une décision. */
export const CibleDependance = z.union([LotIniId, IniId, DecisionId])
export type CibleDependance = z.infer<typeof CibleDependance>

/** Source d'une dépendance : un lot, ou une initiative (son lot implicite, ou l'initiative agrégée). */
export const SourceDependance = z.union([LotIniId, IniId])
export type SourceDependance = z.infer<typeof SourceDependance>

/** Valeurs par défaut : nature `fin_debut`, criticité `bloquante` (la plus visible). */
export const attributsDependance = {
  nature: NatureDependance.default('fin_debut'),
  criticite: CriticiteDependance.default('bloquante'),
  justification: z.string().trim().min(1).max(1000).nullable().default(null),
  /** Nom du livrable attendu de la cible : requis pour la nature `livrable`. */
  livrableAttendu: z.string().trim().min(1).max(500).nullable().default(null),
  /** Proposée (par l'assistant) et pas encore confirmée par un humain : se confirme en redéclarant la dépendance. */
  aConfirmer: z.boolean().default(false),
  /** Écart accepté par une décision d'arbitrage (UX-E29, option « assumer ») : l'alerte devient « assumée ». */
  assumee: z.strictObject({ decision: DecisionId, le: DateIso }).nullable().default(null),
}

export const DependanceDeclaree = z.strictObject({ type: z.literal('depend_de'), cible: CibleDependance, ...attributsDependance })
export type DependanceDeclaree = z.infer<typeof DependanceDeclaree>

/** Un trimestre vaut 90 jours : seule l'indication de l'écart d'un arbitrage proposé l'utilise (hypothèse de l'epic L4-E02). */
export const JOURS_PAR_TRIMESTRE = 90

/** La nature `livrable` exige `livrable_attendu` ; les autres l'ignorent. */
export const livrableAttenduManquant = (d: Pick<DependanceDeclaree, 'nature' | 'livrableAttendu'>): boolean => d.nature === 'livrable' && d.livrableAttendu === null
