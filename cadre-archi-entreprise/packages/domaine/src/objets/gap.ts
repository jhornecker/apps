import { z } from 'zod'
import { GapId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns } from './commun.ts'

export const StatutGap = z.enum(['ouvert', 'couvert', 'resorbe', 'abandonne'])
export const PrioriteGap = z.enum(['basse', 'moyenne', 'haute'])

export const Gap = z.strictObject({
  id: GapId,
  type: z.literal('gap'),
  statut: StatutGap,
  priorite: PrioriteGap,
  etatActuel: z.string().trim().min(1),
  etatCible: z.string().trim().min(1),
  /** Échéance facultative (LLD enjeux-okr, Q1) : nulle par défaut. */
  echeance: DateIso.nullable().default(null),
  ...champsCommuns,
})
export type Gap = z.infer<typeof Gap>
