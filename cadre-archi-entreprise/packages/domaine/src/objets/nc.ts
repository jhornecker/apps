import { z } from 'zod'
import { NcId, RelIniId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, PersonneDesignee } from './commun.ts'

export const StatutNc = z.enum(['ouverte', 'acceptee', 'en_remediation', 'levee'])
export const GraviteNc = z.enum(['mineure', 'moyenne', 'majeure'])
export const SourceNc = z.enum(['instruction', 'audit', 'evaluation', 'notation', 'comite_mep'])

export const Nc = z.strictObject({
  id: NcId,
  type: z.literal('nc'),
  statut: StatutNc,
  gravite: GraviteNc,
  source: SourceNc,
  responsable: PersonneDesignee.nullable().default(null),
  echeance: DateIso.nullable().default(null),
  /** Non-conformité du comité de mise en production (UX-E16) : `bloquante` refuse toute inscription de l'initiative ; omise du fichier tant que fausse. */
  bloquante: z.boolean().default(false),
  /** `documents_manquants` : NC créée par le code quand une release était validée sans ses documents (RG-MEP-045, retirée par UX-E37 Q1) ; plus jamais créée, reste lisible ; omis tant que nul. */
  motif: z.enum(['documents_manquants']).nullable().default(null),
  /** Release rejetée ou validée à l'origine de la NC (`INI-001-R1`) ; omise tant que nulle. */
  release: RelIniId.nullable().default(null),
  ...champsCommuns,
})
export type Nc = z.infer<typeof Nc>
