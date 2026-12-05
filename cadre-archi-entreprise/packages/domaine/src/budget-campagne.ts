import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId } from './id.ts'
import { AnneeExercice, Etp, MontantEuros, MontantSigne } from './budget.ts'
import { Trimestre } from './consolidation.ts'

// Cadre commun des vues de la campagne (UX-E04-F08) : synthèse du bandeau (totaux, enveloppes, capacité), RG-CAD-01 à 06.
// Fonctions pures, montants en euros **non arrondis** (l'arrondi est fait en sortie de requête, jamais ici).

/** Capacité d'un trimestre : charge interne en ETP des initiatives datées, puis avec les « à placer », contre la capacité saisie. */
export const CapaciteTrimestreCampagne = z.strictObject({
  trimestre: Trimestre,
  /** Retenues datées et reliquats. */
  etpDatees: Etp,
  /** Plus les « à placer » (à leur date souhaitée). */
  etpTous: Etp,
  /** Nul : capacité non renseignée. */
  capaciteEtp: Etp.nullable(),
  /** `etpDatees > capaciteEtp` ; sur la ligne globale, aussi dès qu'un portefeuille dépasse (pas de compensation, V8-7). */
  depasse: z.boolean(),
  /** Ligne globale seulement ; vide par portefeuille. */
  portefeuillesEnDepassement: z.array(CodeParametre),
})
export type CapaciteTrimestreCampagne = z.infer<typeof CapaciteTrimestreCampagne>

export const LigneEnveloppeCampagne = z.strictObject({
  /** Nul : les initiatives sans portefeuille. */
  portefeuille: CodeParametre.nullable(),
  enveloppe: MontantEuros.nullable(),
  surReserve: z.boolean(),
  /** Nulle : ni enveloppe ni réserve calculable (enveloppe globale non saisie). */
  reference: MontantSigne.nullable(),
  total: MontantEuros,
  ferme: MontantEuros,
  provisoire: MontantEuros,
  report: MontantEuros,
  ecart: MontantSigne.nullable(),
  /** Nul si l'extension Capacité est inactive (V8-8). */
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
})
export type LigneEnveloppeCampagne = z.infer<typeof LigneEnveloppeCampagne>

export const AlerteCampagne = z.enum(['enveloppes_superieures_au_disponible'])
export type AlerteCampagne = z.infer<typeof AlerteCampagne>

export const SyntheseCampagne = z.strictObject({
  exercice: ExerciceId,
  annee: AnneeExercice,
  trimestres: z.array(Trimestre).length(4),
  /** Nulle tant que l'enveloppe globale n'est pas saisie : le disponible et les écarts le sont alors aussi. */
  enveloppe: MontantEuros.nullable(),
  fraisStructure: MontantEuros,
  runExistant: MontantEuros,
  reliquats: MontantEuros,
  disponible: MontantSigne.nullable(),
  ferme: MontantEuros,
  avecAPlacer: MontantEuros,
  provisoire: MontantEuros,
  ecart: MontantSigne.nullable(),
  ecartFerme: MontantSigne.nullable(),
  report: MontantEuros,
  sommeEnveloppes: MontantEuros,
  reserve: MontantSigne.nullable(),
  portefeuilles: z.array(LigneEnveloppeCampagne),
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
  alertes: z.array(AlerteCampagne),
})
export type SyntheseCampagne = z.infer<typeof SyntheseCampagne>
