import { z } from 'zod'
import { RevId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns } from './commun.ts'

export const StatutRevue = z.enum(['planifiee', 'ordre_du_jour_valide', 'tenue', 'close'])
export const InstanceRevue = z.enum(['design_authority', 'comite_architecture', 'revue_technique'])
export const StatutAction = z.enum(['a_faire', 'fait', 'abandonne'])

export const ActionRevue = z.strictObject({
  libelle: z.string().trim().min(1).max(4000),
  responsable: z.string().trim().min(1).max(200),
  echeance: DateIso,
  statut: StatutAction,
})
export type ActionRevue = z.infer<typeof ActionRevue>

export const Revue = z.strictObject({
  id: RevId,
  type: z.literal('revue'),
  statut: StatutRevue,
  instance: InstanceRevue,
  date: DateIso,
  dureeMin: z.number().int().min(1),
  membres: z.array(z.string().trim().min(1)).default([]),
  ordreDuJourValideLe: DateIso.nullable().default(null),
  packEnvoyeLe: DateIso.nullable().default(null),
  actions: z.array(ActionRevue).default([]),
  ...champsCommuns,
})
export type Revue = z.infer<typeof Revue>
