import { COUT_JOUR_SQUAD_PAR_DEFAUT, exerciceDeTrimestre, type DebutExercice, type Exercice } from './budget.ts'
import { indexDe, periodeDe, trimestreDe, type Placement, type Trimestre } from './consolidation.ts'

// Extension Budget (UX-E03-F02) : coûts d'une initiative et de ses lots. Fonctions pures, au trimestre (comme les placements).
// Les montants sont des entiers dans l'unité de la devise ; seul l'opex par trimestre (run annuel ÷ 4) peut être fractionnaire,
// pour que la somme de quatre trimestres égale exactement le run annuel.

/** Montant rattaché à un trimestre civil `AAAA-Tn`. */
export type MontantTrimestre = { readonly trimestre: Trimestre; readonly montant: number }
export type MontantExercice = { readonly exercice: Exercice; readonly montant: number }

/** Nombre de trimestres de l'opex rendu par `opexParTrimestre` : trois ans, comme le coût sur 3 ans. */
export const TRIMESTRES_OPEX = 12
export const ANNEES_COUT_TOTAL = 3

/**
 * Capex : le build réparti **linéairement** sur les trimestres de la période (début et fin inclus). Le reste de la division va aux
 * premiers trimestres (un montant en plus chacun), la somme égale toujours le build.
 */
export const capexParTrimestre = (build: number, periode: Placement): readonly MontantTrimestre[] => {
  const n = Math.max(1, periode.duree)
  const base = Math.floor(build / n)
  const reste = build - base * n
  const debut = indexDe(periode.debut)
  return Array.from({ length: n }, (_, i) => ({ trimestre: trimestreDe(debut + i), montant: base + (i < reste ? 1 : 0) }))
}

/**
 * Opex : le run annuel ÷ 4 par trimestre, à partir du trimestre qui **suit la fin** de la période, sur `nombre` trimestres
 * (12 par défaut, soit trois ans).
 */
export const opexParTrimestre = (runAnnuel: number, periode: Placement, nombre = TRIMESTRES_OPEX): readonly MontantTrimestre[] => {
  const premier = indexDe(periodeDe(periode).fin) + 1
  return Array.from({ length: nombre }, (_, i) => ({ trimestre: trimestreDe(premier + i), montant: runAnnuel / 4 }))
}

/** Somme par exercice (début d'exercice paramétrable), dans l'ordre chronologique. */
export const agregerParExercice = (montants: readonly MontantTrimestre[], debutMois: DebutExercice = 1): readonly MontantExercice[] => {
  const somme = new Map<Exercice, number>()
  for (const m of montants) {
    const e = exerciceDeTrimestre(m.trimestre, debutMois)
    if (e !== null) somme.set(e, (somme.get(e) ?? 0) + m.montant)
  }
  return [...somme.entries()].toSorted((a, b) => a[0] - b[0]).map(([exercice, montant]) => ({ exercice, montant }))
}

/** Coût sur 3 ans : build + 3 × run annuel. */
export const coutSurTroisAns = (build: number, runAnnuel: number): number => build + ANNEES_COUT_TOTAL * runAnnuel

/** Part d'une enveloppe consommée (0,35 = 35 %) ; `null` quand l'enveloppe n'est pas saisie ou nulle. */
export const partEnveloppe = (montant: number, enveloppe: number | null): number | null => (enveloppe === null || enveloppe <= 0 ? null : montant / enveloppe)

/** Coût journalier d'une squad : celui du portefeuille, à défaut le global. */
export const coutMoyenJourSquad = (portefeuille: number | null | undefined, global: number = COUT_JOUR_SQUAD_PAR_DEFAUT): number => portefeuille ?? global

/** Coût d'un lot : charge × coût journalier de la squad (taille T-shirt) ; `null` quand la charge n'est pas chiffrée. */
export const coutDeLot = (chargeJh: number | null, coutJourSquad: number): number | null => (chargeJh === null ? null : chargeJh * coutJourSquad)

export type CoutInitiative = { readonly build: number; readonly runAnnuel: number; readonly devise: string; /** Vrai : le build n'est pas saisi, il est estimé (développeurs ou taille × coût journalier de la squad). */ readonly estime: boolean }

/**
 * Coût d'une initiative : `valeur.cout` quand il est saisi ; sinon une **estimation** (`buildEstime` : somme des coûts des lots, run à zéro) marquée
 * `estime: true` ; `null` quand ni coût ni charge ne sont connus.
 */
export const coutInitiative = (cout: { readonly build: number; readonly runAnnuel: number; readonly devise: string } | null, buildEstime: number | null, devise = 'EUR'): CoutInitiative | null => {
  if (cout !== null) return { build: cout.build, runAnnuel: cout.runAnnuel, devise: cout.devise, estime: false }
  if (buildEstime === null) return null
  return { build: Math.round(buildEstime), runAnnuel: 0, devise, estime: true }
}

export type EcartLots = {
  readonly build: number
  readonly sommeLots: number
  /** Somme des lots − build (positif : les lots coûtent plus que le build). */
  readonly ecart: number
  readonly lotsNonChiffres: number
  /** Vrai quand la somme des lots chiffrés diffère du build, ou qu'un lot n'est pas chiffré. */
  readonly signale: boolean
}

/** Écart « somme des lots ≠ build » ; `null` sans lot ou quand le build lui-même est estimé (il vaudrait la somme par construction). */
export const ecartLots = (build: number, estime: boolean, coutsLots: readonly (number | null)[]): EcartLots | null => {
  if (coutsLots.length === 0 || estime) return null
  const sommeLots = coutsLots.reduce<number>((s, c) => s + (c ?? 0), 0)
  const lotsNonChiffres = coutsLots.filter((c) => c === null).length
  const ecart = sommeLots - build
  return { build, sommeLots, ecart, lotsNonChiffres, signale: ecart !== 0 || lotsNonChiffres > 0 }
}

/** Période englobante de placements (`null` sans placement). */
export const periodeDePlacements = (placements: readonly Placement[]): Placement | null => {
  const premier = placements[0]
  if (premier === undefined) return null
  let debut = indexDe(premier.debut)
  let fin = indexDe(periodeDe(premier).fin)
  for (const p of placements) {
    debut = Math.min(debut, indexDe(p.debut))
    fin = Math.max(fin, indexDe(periodeDe(p).fin))
  }
  return { debut: trimestreDe(debut), duree: fin - debut + 1 }
}
