import { z } from 'zod'
import { EnjId } from '../id.ts'
import { champsCommuns } from './commun.ts'

export const StatutEnjeu = z.enum(['propose', 'valide', 'abandonne'])
export const OrigineEnjeu = z.enum(['sdsi', 'initiative'])

export const Enjeu = z.strictObject({
  id: EnjId,
  type: z.literal('enjeu'),
  statut: StatutEnjeu,
  origine: OrigineEnjeu,
  porteur: z.string().trim().min(1).nullable().default(null),
  /** `null` tant que l'indicateur n'est pas défini : alimente le badge « enjeux sans indicateur ». */
  indicateur: z.string().trim().min(1).nullable().default(null),
  horizon: z.number().int().min(2000).max(2100).nullable().default(null),
  ...champsCommuns,
})
export type Enjeu = z.infer<typeof Enjeu>
