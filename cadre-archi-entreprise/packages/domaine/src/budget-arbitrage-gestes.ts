import { z } from 'zod'
import { MontantEuros, SousEnveloppe, type EtalementExercice } from './budget.ts'
import { Trimestre } from './consolidation.ts'
import { DureeTrimestres } from './temps.ts'
import { montantsInitiative, trimestresNominauxDansExercice, type ContexteMontants, type InitiativeMontants, type MontantsInitiative } from './budget-montants.ts'

// Gestes d'arbitrage « étaler » et « réduire » (UX-E04-F06) : RG-ETA-01 à 06, RG-RED-01 à 07. Fonctions pures et déterministes ;
// le front et les commandes n'en refont aucun calcul. Montants en euros non arrondis, sauf ce qui est **écrit** (arrondi à l'euro, RG-ETA-04).

/** Montant saisi à l'écran : un nombre fini, arrondi ou refusé par les règles (jamais « corrigé » en silence par le schéma). */
export const MontantSaisi = z.number().min(-1_000_000_000_000).max(1_000_000_000_000)

export const HypotheseArbitrage = z.strictObject({
  /** Étaler : le build financé sur l'exercice ; `null` annule l'étalement. */
  build: MontantSaisi.nullable().optional(),
  /** Réduire : le nouveau coût total alloué. */
  coutTotal: MontantSaisi.optional(),
  demarrage: Trimestre.nullable().optional(),
  dureeTrimestres: DureeTrimestres.optional(),
})
export type HypotheseArbitrage = z.infer<typeof HypotheseArbitrage>

export const EtatArbitrage = z.strictObject({
  coutTotalDemande: MontantEuros,
  coutTotalAlloue: MontantEuros,
  partAnterieure: MontantEuros,
  buildExercice: MontantEuros,
  buildNominalExercice: MontantEuros,
  plafondBuildExercice: MontantEuros,
  report: MontantEuros,
  runExercice: z.number().int(),
  totalExercice: z.number().int(),
  dureeReference: DureeTrimestres,
  dureeEffective: DureeTrimestres,
  etalee: z.boolean(),
  debutEffectif: Trimestre.nullable(),
  finEffective: Trimestre.nullable(),
  sousEnveloppesAllouees: z.array(SousEnveloppe),
})
export type EtatArbitrage = z.infer<typeof EtatArbitrage>

export const RefusArbitrage = z.enum([
  'build_nul', 'build_superieur_au_plafond', 'sans_build_sur_l_exercice',
  'hausse_interdite', 'aucun_changement', 'inferieur_a_la_part_anterieure', 'cout_nul', 'motif_requis',
])
export type RefusArbitrage = z.infer<typeof RefusArbitrage>

export const ApercuArbitrage = z.strictObject({ avant: EtatArbitrage, apres: EtatArbitrage, refus: RefusArbitrage.nullable() })
export type ApercuArbitrage = z.infer<typeof ApercuArbitrage>

/** Ce que les gestes lisent et écrivent d'une initiative. */
export type InitiativeGeste = InitiativeMontants
/** Ce que les gestes écrivent : le coût alloué, l'étalement, et, pour l'aperçu, le calendrier. */
export type EcritureGeste = Pick<InitiativeGeste, 'coutTotalAlloue' | 'etalement'>

/** Tolérance d'arrondi à l'euro : un build à moins de 0,5 € du nominal est le nominal. */
const TOLERANCE = 0.5
const MOTIF_MIN = 3

const montants = (i: InitiativeGeste, ctx: ContexteMontants): MontantsInitiative => montantsInitiative(i, ctx)
const nominalDe = (m: MontantsInitiative): number => m.buildNominalExercice

// --- Étaler ---

/**
 * RG-ETA-03 : refus d'un build saisi, ou `null`. Aucun trimestre nominal dans l'exercice (ou initiative sans début effectif) : `sans_build_sur_l_exercice` ;
 * `build ≤ 0` : `build_nul` (pour tout reporter, on change le démarrage) ; au-delà du plafond (RG-ETA-02) : `build_superieur_au_plafond`.
 */
export const controlerEtalement = (i: InitiativeGeste, ctx: ContexteMontants, build: number): RefusArbitrage | null => {
  const m = montants(i, ctx)
  if (!m.chiffree || trimestresNominauxDansExercice(m.debutEffectif, m.dureeReference, ctx.trimestres) === 0) return 'sans_build_sur_l_exercice'
  if (build <= 0) return 'build_nul'
  if (build > m.plafondBuildExercice + TOLERANCE) return 'build_superieur_au_plafond'
  return null
}

/**
 * RG-ETA-04 : l'étalement à écrire. `null` si `build` est nul ou s'écarte de moins de 0,5 € du nominal du coût alloué (retour au nominal) ;
 * sinon `{ exercice, build }` arrondi à l'euro. Report, rythme, durée effective et début du run se recalculent (RG-BUD-08, RG-BUD-11).
 */
export const etalementAEcrire = (i: InitiativeGeste, ctx: ContexteMontants, build: number | null): EtalementExercice | null => {
  if (build === null) return null
  const nominal = nominalDe(montants({ ...i, etalement: null }, ctx))
  return Math.abs(build - nominal) < TOLERANCE ? null : { exercice: ctx.exercice, build: Math.round(build) }
}

/** RG-ETA-05 : une durée de référence modifiée annule l'étalement. */
export const apresChangementDeDuree = <T extends InitiativeGeste>(avant: T, apres: T): T =>
  avant.dureeTrimestres === apres.dureeTrimestres ? apres : { ...apres, etalement: null }

/**
 * RG-ETA-06 : un démarrage modifié (ou remis « à placer ») conserve l'étalement s'il reste valide au sens de RG-ETA-03 avec le nouveau début, sinon
 * l'annule. `ctx` est celui de l'exercice de l'étalement ; un étalement posé sur un autre exercice est jugé sur le sien (l'appelant fournit le contexte).
 */
export const apresChangementDeDemarrage = <T extends InitiativeGeste>(avant: T, apres: T, ctx: ContexteMontants): T => {
  if (apres.etalement === null || avant.demarrage === apres.demarrage) return apres
  const etalement = apres.etalement
  return controlerEtalement({ ...apres, etalement: null }, ctx, etalement.build) === null ? apres : { ...apres, etalement: null }
}

// --- Réduire ---

/**
 * RG-RED-01 : refus d'une réduction, ou `null`. `nouveau` est arrondi à l'euro. Plus que l'alloué : `hausse_interdite` ; égal : `aucun_changement` ;
 * moins de 1 € : `cout_nul` ; moins que la part antérieure : `inferieur_a_la_part_anterieure` ; motif de moins de trois caractères (après `trim`) : `motif_requis`.
 * `motif` est omis à l'aperçu (le motif n'est contrôlé qu'à l'écriture).
 */
export const controlerReduction = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number, motif?: string): RefusArbitrage | null => {
  const m = montants(i, ctx)
  const cible = Math.round(nouveau)
  if (cible > Math.round(m.coutTotalAlloue)) return 'hausse_interdite'
  if (cible === Math.round(m.coutTotalAlloue)) return 'aucun_changement'
  if (cible < 1) return 'cout_nul'
  if (cible < m.partAnterieure - TOLERANCE) return 'inferieur_a_la_part_anterieure'
  if (motif !== undefined && motif.trim().length < MOTIF_MIN) return 'motif_requis'
  return null
}

/**
 * RG-RED-02 : imputation de la coupe, **d'abord sur le report**, puis sur le build de l'exercice. `R' = max(0, R − coupe)`,
 * `B' = min(B, nouveau − antérieur)`. Invariant : `antérieur + B' + R' = nouveau`.
 */
export const imputerReduction = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number): { readonly build: number; readonly report: number } => {
  const m = montants(i, ctx)
  const coupe = m.coutTotalAlloue - nouveau
  return { build: Math.max(0, Math.min(m.buildExercice, nouveau - m.partAnterieure)), report: Math.max(0, m.report - coupe) }
}

/**
 * RG-RED-03 : ce qu'écrit une réduction : `coutTotalAlloue = nouveau` et l'étalement qui conserve le build imputé (`B'`) ; `null` si aucun trimestre
 * nominal ne tombe dans l'exercice ou si `B'` est le nominal du nouveau coût. Les sous-enveloppes ne sont pas touchées (RG-RED-04 : prorata calculé).
 */
export const reductionAEcrire = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number): EcritureGeste => {
  const cible = Math.round(nouveau)
  const { build } = imputerReduction(i, ctx, cible)
  const sansEtalement: InitiativeGeste = { ...i, coutTotalAlloue: cible, etalement: null }
  const m = montants(sansEtalement, ctx)
  const n = trimestresNominauxDansExercice(m.debutEffectif, m.dureeReference, ctx.trimestres)
  const etalement = n === 0 || Math.abs(build - nominalDe(m)) < TOLERANCE ? null : { exercice: ctx.exercice, build: Math.round(build) }
  return { coutTotalAlloue: cible, etalement }
}

// --- Aperçu ---

const etat = (m: MontantsInitiative): EtatArbitrage => ({
  coutTotalDemande: m.coutTotalDemande,
  coutTotalAlloue: m.coutTotalAlloue,
  partAnterieure: m.partAnterieure,
  buildExercice: m.buildExercice,
  buildNominalExercice: m.buildNominalExercice,
  plafondBuildExercice: m.plafondBuildExercice,
  report: m.report,
  runExercice: m.runExercice,
  totalExercice: m.totalExercice,
  dureeReference: m.dureeReference,
  dureeEffective: m.dureeEffective,
  etalee: m.etalee,
  debutEffectif: m.debutEffectif,
  finEffective: m.finEffective,
  sousEnveloppesAllouees: m.sousEnveloppesAllouees,
})

/** Le calendrier et le coût alloué d'une initiative après une hypothèse, et le premier refus (RG-ETA-03, RG-RED-01). */
type Application = { readonly initiative: InitiativeGeste; readonly refus: RefusArbitrage | null }

const appliquer = (i: InitiativeGeste, ctx: ContexteMontants, h: HypotheseArbitrage): Application => {
  let courante: InitiativeGeste = i
  if (h.dureeTrimestres !== undefined) courante = apresChangementDeDuree(courante, { ...courante, dureeTrimestres: h.dureeTrimestres })
  if (h.demarrage !== undefined) courante = apresChangementDeDemarrage(courante, { ...courante, demarrage: h.demarrage }, ctx)
  if (h.coutTotal !== undefined) {
    const refus = controlerReduction(courante, ctx, h.coutTotal)
    if (refus !== null) return { initiative: i, refus }
    courante = { ...courante, ...reductionAEcrire(courante, ctx, h.coutTotal) }
  }
  if (h.build !== undefined) {
    if (h.build !== null) {
      const refus = controlerEtalement(courante, ctx, h.build)
      if (refus !== null) return { initiative: i, refus }
    }
    courante = { ...courante, etalement: etalementAEcrire(courante, ctx, h.build) }
  }
  return { initiative: courante, refus: null }
}

/**
 * RG-RED-07 : « avant / après » d'une hypothèse, appliquée dans l'ordre démarrage et durée (RG-ETA-05, 06), coût total (RG-RED-02, 03), puis build
 * (RG-ETA-04). `refus` : le premier refus rencontré ; alors `apres = avant`. Le motif n'est pas contrôlé ici.
 */
export const apercuArbitrage = (i: InitiativeGeste, ctx: ContexteMontants, h: HypotheseArbitrage): ApercuArbitrage => {
  const avant = etat(montants(i, ctx))
  const { initiative, refus } = appliquer(i, ctx, h)
  return { avant, apres: refus === null ? etat(montants(initiative, ctx)) : avant, refus }
}
