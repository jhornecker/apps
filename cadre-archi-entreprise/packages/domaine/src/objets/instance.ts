import { z } from 'zod'
import { InstanceId } from '../id.ts'
import { CodeParametre } from '../portefeuilles.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns } from './commun.ts'

/**
 * Une séance d'une instance (ADR projet « ID, statuts et séances ») : `INS-NN` désigne une occurrence datée ; l'instance au sens de
 * la spec (le comité) est l'ensemble des séances de même `typeInstance` et de même portefeuille. `revue_architecture` n'existe
 * qu'avec l'extension Architecture.
 */
export const TypeInstance = z.enum(['comite_portefeuille', 'comite_dsi', 'revue_architecture'])
export type TypeInstance = z.infer<typeof TypeInstance>

export const StatutInstance = z.enum(['planifiee', 'ordre_du_jour_valide', 'tenue', 'close'])
/** Organe d'une revue d'architecture : l'ancien champ `instance` du MVP. */
export const OrganeInstance = z.enum(['design_authority', 'comite_architecture', 'revue_technique'])
export const StatutAction = z.enum(['a_faire', 'fait', 'abandonne'])

export const ActionRevue = z.strictObject({
  libelle: z.string().trim().min(1).max(4000),
  responsable: z.string().trim().min(1).max(200),
  echeance: DateIso,
  statut: StatutAction,
})
export type ActionRevue = z.infer<typeof ActionRevue>

export const Instance = z.strictObject({
  id: InstanceId,
  type: z.literal('instance'),
  statut: StatutInstance,
  typeInstance: TypeInstance,
  organe: OrganeInstance.nullable().default(null),
  /** Portefeuille du comité (code paramétré, jamais refusé) ; nul : séance sans portefeuille. */
  portefeuille: CodeParametre.nullable().default(null),
  date: DateIso,
  dureeMin: z.number().int().min(1),
  membres: z.array(z.string().trim().min(1)).default([]),
  ordreDuJourValideLe: DateIso.nullable().default(null),
  packEnvoyeLe: DateIso.nullable().default(null),
  actions: z.array(ActionRevue).default([]),
  ...champsCommuns,
})
export type Instance = z.infer<typeof Instance>
