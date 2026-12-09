import { z } from 'zod'
import { ClicheId } from './id.ts'
import { BudgetCliche, NatureCliche } from './budget-snapshots.ts'
import { Personne } from './objets/commun.ts'
import { DateIso, Instant } from './temps.ts'

/** `ClicheId` vit dans `id.ts` (UX-E04-F04) ; réexporté ici pour ne casser aucun import. */
export { ClicheId }

/**
 * Snapshot d'un exercice budgétaire (UX-E04-F04, UX-E12-F06) : écrit une fois, jamais modifié, motif obligatoire. Depuis UX-E12-L3 un cliché
 * n'est plus que cela : la copie de la roadmap qu'il portait (composition, placements, verdicts) est retirée, `budget` est requis. Une
 * seule liste de photos (D7). Un fichier d'avant, qui porte encore cette copie, est rejeté par le schéma strict (aucune migration).
 */
export const Cliche = z.strictObject({
  id: ClicheId,
  date: DateIso,
  auteur: Personne,
  motif: z.string().trim().min(1).max(500),
  /** Instant de la prise (ordre, âge, « modifications depuis ») ; nul pour un cliché d'avant : `date` fait foi (UX-E04-F04). */
  horodatage: Instant.nullable().default(null),
  nature: NatureCliche.default('manuel'),
  officiel: z.boolean().default(false),
  /** Snapshot restauré, pour un snapshot `avant_restauration` (ancien, lu seulement : la restauration est retirée, RV33). */
  restaure: ClicheId.nullable().default(null),
  /** Contenu budget de la campagne : enveloppes et champs budget des initiatives. */
  budget: BudgetCliche,
}).superRefine((c, ctx) => {
  if (c.officiel && c.nature !== 'ouverture_exercice' && c.nature !== 'cloture_exercice') ctx.addIssue({ code: 'custom', path: ['officiel'], message: 'officiel_exige_ouverture' })
  if ((c.restaure !== null) !== (c.nature === 'avant_restauration')) ctx.addIssue({ code: 'custom', path: ['restaure'], message: 'restaure_exige_avant_restauration' })
})
export type Cliche = z.infer<typeof Cliche>
