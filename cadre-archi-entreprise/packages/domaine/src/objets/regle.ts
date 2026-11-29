import { z } from 'zod'
import { RegId } from '../id.ts'
import { champsCommuns } from './commun.ts'

export const StatutRegle = z.enum(['brouillon', 'active', 'retiree'])
export const FamilleRegle = z.enum(['donnees', 'integration', 'build', 'saas', 'code', 'securite'])
export const NiveauRegle = z.enum(['principe', 'urbanisme', 'standard_technique'])
export const ForceRegle = z.enum(['obligatoire', 'recommandee'])
export const VerificationRegle = z.enum(['code', 'flux', 'entretien'])
export const OrigineRegle = z.enum(['architecte', 'adr'])

export const Regle = z.strictObject({
  id: RegId,
  type: z.literal('regle'),
  statut: StatutRegle,
  famille: FamilleRegle,
  niveau: NiveauRegle,
  force: ForceRegle,
  verification: VerificationRegle,
  critere: z.string().trim().min(1),
  /** Catégories qui déclenchent la règle (`donnees_client`, `build`, `saas`…), en codes neutres. */
  applicabilite: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)).default([]),
  source: z.string().trim().min(1).nullable().default(null),
  origine: OrigineRegle,
  version: z.number().int().min(1).default(1),
  ...champsCommuns,
})
export type Regle = z.infer<typeof Regle>
