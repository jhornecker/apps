import { z } from 'zod'
import { AdrId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne } from './commun.ts'

export const StatutAdr = z.enum(['brouillon', 'propose', 'accepte', 'refuse', 'remplace', 'deprecie'])

export const Adr = z.strictObject({
  id: AdrId,
  type: z.literal('adr'),
  statut: StatutAdr,
  decideur: z.string().trim().min(1),
  dateDecision: DateIso.nullable().default(null),
  /** `assistant` si le brouillon vient de l'IA ; la trace du modèle et du prompt est dans l'historique. */
  generePar: z.literal('assistant').nullable().default(null),
  validePar: Personne.nullable().default(null),
  ...champsCommuns,
})
export type Adr = z.infer<typeof Adr>
