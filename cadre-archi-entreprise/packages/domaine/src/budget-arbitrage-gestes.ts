import { z } from 'zod'
import { MontantEuros, SousEnveloppe, type EtalementExercice } from './budget.ts'
import { indexDe, Trimestre } from './consolidation.ts'
import { DureeTrimestres } from './temps.ts'
import { repartirAuPlusFortReste } from './budget-arrondi.ts'
import { anneeDeExercice, montantsInitiative, trimestresNominauxDansExercice, type ContexteMontants, type InitiativeMontants, type MontantsInitiative } from './budget-montants.ts'

// Gestes d'arbitrage « étaler » et « ajuster » (UX-E04-F06, amendé par L6) : RG-ETA-01 à 06, RG-AJU-01 à 03. Fonctions pures et déterministes ;
// le front et les commandes n'en refont aucun calcul. Montants en euros non arrondis, sauf ce qui est **écrit** (arrondi à l'euro, RG-ETA-04).

/** Montant saisi à l'écran : un nombre fini, arrondi ou refusé par les règles (jamais « corrigé » en silence par le schéma). */
export const MontantSaisi = z.number().min(-1_000_000_000_000).max(1_000_000_000_000)

export const HypotheseArbitrage = z.strictObject({
  /** Étaler : le build financé sur l'exercice ; `null` annule l'étalement. */
  build: MontantSaisi.nullable().optional(),
  /** Ajuster : le nouveau coût total alloué (à la hausse ou à la baisse). */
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
  'aucun_changement', 'inferieur_a_la_part_anterieure', 'cout_nul', 'termine_avant_l_exercice',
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

// --- Ajuster le coût total (L6, RG-AJU-01 à 03) ---

/**
 * RG-AJU-01 : refus d'un ajustement du coût total, ou `null`. `nouveau` est arrondi à l'euro. Dans l'ordre : égal à l'alloué (arrondi) : `aucun_changement` ;
 * moins de 1 € : `cout_nul` ; moins que la part antérieure : `inferieur_a_la_part_anterieure` ; hausse d'une initiative sans build ni report dont tout le
 * phasage nominal précède l'exercice : `termine_avant_l_exercice`. **Aucun plafond** (ni l'alloué, ni le demandé) et le motif n'est plus contrôlé.
 */
export const controlerAjustement = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number): RefusArbitrage | null => {
  const m = montants(i, ctx)
  const cible = Math.round(nouveau)
  if (cible === Math.round(m.coutTotalAlloue)) return 'aucun_changement'
  if (cible < 1) return 'cout_nul'
  if (cible < m.partAnterieure - TOLERANCE) return 'inferieur_a_la_part_anterieure'
  const base = m.coutTotalAlloue - m.partAnterieure
  if (base < TOLERANCE && cible > m.coutTotalAlloue && m.debutEffectif !== null) {
    const finNominale = indexDe(m.debutEffectif) + m.dureeReference - 1
    if (finNominale < indexDe(ctx.trimestres[0])) return 'termine_avant_l_exercice'
  }
  return null
}

/**
 * RG-AJU-02 : imputation de l'écart **au prorata** du build de l'exercice et du report (la part antérieure reste figée). `S = B + R`, `S' = nouveau − antérieur` :
 * `B' = B × S' ÷ S`, `R' = S' − B'`. Si `S < 0,5` (tout est antérieur) : `B' = B_nom(nouveau)` (RG-ETA-01). Invariant : `antérieur + B' + R' = nouveau`.
 * Valeurs non arrondies.
 */
export const imputerAjustement = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number): { readonly build: number; readonly report: number } => {
  const m = montants(i, ctx)
  const base = m.buildExercice + m.report
  const baseNouvelle = nouveau - m.partAnterieure
  if (base >= TOLERANCE) {
    const build = (m.buildExercice * baseNouvelle) / base
    return { build, report: baseNouvelle - build }
  }
  const nominal = nominalDe(montants({ ...i, coutTotalAlloue: nouveau, etalement: null }, ctx))
  return { build: nominal, report: baseNouvelle - nominal }
}

/**
 * RG-AJU-03 et RG-AJU-05 : ce qu'écrit un ajustement : `coutTotalAlloue = nouveau` (entier) et l'étalement qui conserve le build imputé (`B'`, arrondi à
 * l'euro) ; `null` si aucun trimestre nominal ne tombe dans l'exercice ou si `B'` est le nominal du nouveau coût (une initiative au nominal reste au nominal).
 * Le report n'est jamais écrit. Un étalement posé sur un exercice antérieur (figé, RG-PAS-06) est conservé tel quel.
 */
export const ajustementAEcrire = (i: InitiativeGeste, ctx: ContexteMontants, nouveau: number): EcritureGeste => {
  const cible = Math.round(nouveau)
  // F14 (V14-11) : après une revue du reste à faire, l'écart se répartit sur le reste (phasage revu) ; aucun étalement n'est écrit.
  if ((i.resteAFaire ?? null) !== null) return { coutTotalAlloue: cible, etalement: i.etalement }
  if (i.etalement !== null && anneeDeExercice(i.etalement.exercice) < anneeDeExercice(ctx.exercice)) return { coutTotalAlloue: cible, etalement: i.etalement }
  const { build } = imputerAjustement(i, ctx, cible)
  const sansEtalement: InitiativeGeste = { ...i, coutTotalAlloue: cible, etalement: null }
  const m = montants(sansEtalement, ctx)
  const n = trimestresNominauxDansExercice(m.debutEffectif, m.dureeReference, ctx.trimestres)
  const etalement = n === 0 || Math.abs(build - nominalDe(m)) < TOLERANCE ? null : { exercice: ctx.exercice, build: Math.round(build) }
  return { coutTotalAlloue: cible, etalement }
}

// --- Aperçu ---

/**
 * RG-AJU-06 : l'état arrondi à l'euro pour l'affichage. `partAnterieure`, `buildExercice` et `report` sont arrondis **ensemble** au plus fort reste :
 * leur somme est `round(coutTotalAlloue)`. Les autres montants sont arrondis un à un.
 */
export const etatArbitrageArrondi = (e: EtatArbitrage): EtatArbitrage => {
  const [partAnterieure = 0, buildExercice = 0, report = 0] = repartirAuPlusFortReste([e.partAnterieure, e.buildExercice, e.report], 1)
  const r = Math.round
  return {
    ...e,
    coutTotalDemande: r(e.coutTotalDemande), coutTotalAlloue: r(e.coutTotalAlloue), partAnterieure, buildExercice, report,
    buildNominalExercice: r(e.buildNominalExercice), plafondBuildExercice: r(e.plafondBuildExercice), runExercice: r(e.runExercice),
    totalExercice: r(e.totalExercice), sousEnveloppesAllouees: e.sousEnveloppesAllouees.map((s) => ({ ...s, montant: r(s.montant) })),
  }
}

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

/** Le calendrier et le coût alloué d'une initiative après une hypothèse, et le premier refus (RG-ETA-03, RG-AJU-01). */
type Application = { readonly initiative: InitiativeGeste; readonly refus: RefusArbitrage | null }

const appliquer = (i: InitiativeGeste, ctx: ContexteMontants, h: HypotheseArbitrage): Application => {
  let courante: InitiativeGeste = i
  if (h.dureeTrimestres !== undefined) courante = apresChangementDeDuree(courante, { ...courante, dureeTrimestres: h.dureeTrimestres })
  if (h.demarrage !== undefined) courante = apresChangementDeDemarrage(courante, { ...courante, demarrage: h.demarrage }, ctx)
  if (h.coutTotal !== undefined) {
    const refus = controlerAjustement(courante, ctx, h.coutTotal)
    if (refus !== null) return { initiative: i, refus }
    courante = { ...courante, ...ajustementAEcrire(courante, ctx, h.coutTotal) }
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
 * RG-AJU-06 : « avant / après » d'une hypothèse, appliquée dans l'ordre démarrage et durée (RG-ETA-05, 06), coût total (RG-AJU-02, 03), puis build
 * (RG-ETA-04). `refus` : le premier refus rencontré ; alors `apres = avant`. Les montants de la part antérieure, du build et du report sont arrondis ensemble (somme exacte).
 */
export const apercuArbitrage = (i: InitiativeGeste, ctx: ContexteMontants, h: HypotheseArbitrage): ApercuArbitrage => {
  const avant = etat(montants(i, ctx))
  const { initiative, refus } = appliquer(i, ctx, h)
  return { avant, apres: refus === null ? etat(montants(initiative, ctx)) : avant, refus }
}
