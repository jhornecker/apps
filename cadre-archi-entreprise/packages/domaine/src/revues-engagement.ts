import { z } from 'zod'
import { LotIniId } from './id.ts'

// Revues d'engagement (UX-E21, LLD `docs/lld/revue-engagement.md`). Ce fichier ne porte, pour l'instant, que les types partagés avec la
// décision (options et demandes) ; le schéma de la revue et ses règles arrivent à l'étape R2b. Il n'importe que `id.ts` : aucun cycle.

/** Périmètre d'une revue ou d'une option : l'initiative entière, ou 1 à 20 lots distincts de l'initiative (D18). */
export const PerimetreRevue = z.discriminatedUnion('portee', [
  z.strictObject({ portee: z.literal('initiative') }),
  z.strictObject({
    portee: z.literal('lots'),
    lots: z.array(LotIniId).min(1).max(20).refine((l) => new Set(l).size === l.length, { message: 'lot_en_double' }),
  }),
])
export type PerimetreRevue = z.infer<typeof PerimetreRevue>

/** Nature d'une demande au comité : la demande initiale du projet, ou un supplément. */
export const NatureDemande = z.enum(['initiale', 'supplementaire'])
export type NatureDemande = z.infer<typeof NatureDemande>

/** Écart demandé (nommé ainsi : `EcartBudget` existe déjà pour les snapshots) au budget validé à ce jour (T4) : montant (peut être négatif) et durée en trimestres, chacun facultatif. */
export const EcartBudgetDemande = z.strictObject({
  montant: z.number().finite().nullable().default(null),
  dureeTrimestres: z.number().int().nullable().default(null),
})
export type EcartBudgetDemande = z.infer<typeof EcartBudgetDemande>
