import { z } from 'zod'
import { ClicheId, DecisionId, InstanceId } from './id.ts'
import { MontantEuros, MontantSigne } from './budget.ts'
import { CodeParametre } from './codes.ts'
import { Personne } from './objets/commun.ts'
import { Instant } from './temps.ts'

// Bilan figé et clôture d'une campagne (UX-E04-F15, V15-1 ; LLD `docs/lld/UX-E04-F15.md`). Schémas seuls : importés par `objets/exercice.ts` et
// `budget-snapshots.ts` sans cycle. Montants en euros entiers (arrondis à la clôture) ; un indicateur sans base vaut `null`, jamais 0.

export const PortefeuilleBilan = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: MontantEuros.nullable(),
  passe: MontantSigne,
  base: MontantSigne.nullable(),
  retenu: MontantSigne,
  ecart: MontantSigne.nullable(),
})
export type PortefeuilleBilan = z.infer<typeof PortefeuilleBilan>

/** RG-CLO-01 (1) : le bilan figé à la clôture ; il fait foi pour la base et le retenu affichés de la campagne clôturée (Q3). */
export const BilanCampagne = z.strictObject({
  base: MontantSigne.nullable(),
  retenu: MontantSigne,
  ecart: MontantSigne.nullable(),
  portefeuilles: z.array(PortefeuilleBilan).max(100),
  /** Peut être négatif (charges fixes supérieures à l'enveloppe). */
  disponible: MontantSigne.nullable(),
  atterrissage: MontantSigne.nullable(),
  ecartAtterrissage: MontantSigne.nullable(),
  /** Projection de l'annuelle à l'instant de la clôture (retenu + projeté, RG-PER-11). */
  projection: MontantSigne,
})
export type BilanCampagne = z.infer<typeof BilanCampagne>

/** Clôture d'une campagne (V15-1) : posée par `cloturerCampagne` ou `cloturerExercice`, retirée par `rouvrirCampagne` (V15-11). */
export const ClotureCampagne = z.strictObject({
  le: Instant,
  par: Personne,
  /** Snapshot final (`cloture_campagne`) ou, pour l'annuelle, cliché de clôture de l'exercice (`cloture_exercice`). */
  snapshot: ClicheId,
  /** Snapshot « Projection après » (`projection_periode`) ; nul pour l'annuelle. */
  projection: ClicheId.nullable(),
  decision: DecisionId,
  /** Séance où la décision est inscrite ; nulle : clôture sans séance (Q2). */
  seance: InstanceId.nullable(),
  bilan: BilanCampagne,
})
export type ClotureCampagne = z.infer<typeof ClotureCampagne>
