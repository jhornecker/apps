import { z } from 'zod'
import { NcId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne } from './commun.ts'

export const StatutNc = z.enum(['ouverte', 'acceptee', 'en_remediation', 'levee'])
export const GraviteNc = z.enum(['mineure', 'moyenne', 'majeure'])
export const SourceNc = z.enum(['instruction', 'audit', 'evaluation'])

export const Nc = z.strictObject({
  id: NcId,
  type: z.literal('nc'),
  statut: StatutNc,
  gravite: GraviteNc,
  source: SourceNc,
  responsable: Personne.nullable().default(null),
  echeance: DateIso.nullable().default(null),
  ...champsCommuns,
})
export type Nc = z.infer<typeof Nc>
