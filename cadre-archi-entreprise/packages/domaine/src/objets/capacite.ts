import { z } from 'zod'
import { CapId } from '../id.ts'
import { Criticite } from './application.ts'
import { champsCommuns, PersonneDesignee } from './commun.ts'

export const StatutCapacite = z.enum(['active', 'retiree'])
/** Arborescence POS (urbanisme du SI) : zone fonctionnelle > quartier > îlot (macro-capacité) > capacité métier (fonction). */
export const NiveauCapacite = z.enum(['zone', 'quartier', 'ilot', 'capacite_metier'])
export type NiveauCapacite = z.infer<typeof NiveauCapacite>

const noteSurCinq = z.number().int().min(1).max(5).nullable().default(null)

export const Capacite = z.strictObject({
  id: CapId,
  type: z.literal('capacite'),
  statut: StatutCapacite,
  niveau: NiveauCapacite,
  /**
   * `null` pour une zone ; sinon la capacité du niveau immédiatement supérieur, fixée à la création. Facultatif dans le schéma stocké :
   * hors zone, `null` désigne une orpheline (parent supprimé, sans cascade ; ADR `ADR-PROJET-capacites-orphelines`).
   */
  parent: CapId.nullable().default(null),
  responsableMetier: PersonneDesignee.nullable().default(null),
  maturiteActuelle: noteSurCinq,
  maturiteCible: noteSurCinq,
  criticite: Criticite.nullable().default(null),
  ...champsCommuns,
})
export type Capacite = z.infer<typeof Capacite>
