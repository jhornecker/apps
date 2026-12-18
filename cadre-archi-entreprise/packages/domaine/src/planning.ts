import { z } from 'zod'
import { DureeTrimestres, type DureeTrimestres as Duree } from './temps.ts'

// Paramétrage du planning (UX-E40, LLD `docs/lld/planning-budget-lots.md` § 3.4, RG-LOT-04) : durée maximale d'un lot et de l'étendue d'une initiative.
// La borne s'applique aux ENTRÉES de commande ; le schéma stocké `DureeTrimestres` garde son plafond absolu de 40 : les fichiers existants se relisent.

/** Borne par défaut : 8 trimestres. */
export const DUREE_MAX_PAR_DEFAUT = 8
/** Plafond absolu du schéma stocké. */
export const DUREE_MAX_ABSOLUE = 40

export const ParametragePlanning = z.strictObject({
  duree_max_trimestres: z.number().int().min(1).max(DUREE_MAX_ABSOLUE).default(DUREE_MAX_PAR_DEFAUT),
  // « Je dépasse » (UX-E40, W8) : au-delà de ce que le coût accordé tolère, l'ajustement passe en comité. Deux seuils facultatifs : en k€ et en % du coût accordé.
  seuil_depassement_keur: z.number().min(0).max(1_000_000).optional(),
  seuil_depassement_pct: z.number().min(0).max(1000).optional(),
})
export type ParametragePlanning = z.infer<typeof ParametragePlanning>
export const PARAMETRAGE_PLANNING_PAR_DEFAUT: ParametragePlanning = { duree_max_trimestres: DUREE_MAX_PAR_DEFAUT }

/** Borne de saisie du paramétrage (8 si le fichier n'en dit rien). */
export const dureeMaxDeSaisie = (p: Pick<ParametragePlanning, 'duree_max_trimestres'> | null | undefined): number => p?.duree_max_trimestres ?? DUREE_MAX_PAR_DEFAUT

/** Vrai quand une durée saisie respecte la borne (entier de 1 à `max`). */
export const dureeDansLaBorne = (duree: Duree | number, max: number): boolean => DureeTrimestres.safeParse(duree).success && duree >= 1 && duree <= max
