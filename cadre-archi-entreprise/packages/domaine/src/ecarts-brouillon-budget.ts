import type { BudgetRoadmap } from './budget-roadmap.ts'
import type { PortefeuilleVueCapacitaire, VerdictVueCapacitaire } from './capacite-vue-trimestre.ts'

// Budget et capacité sur le brouillon de roadmap (UX-E03-F05) : écarts entre le calcul de la roadmap en vigueur et celui du brouillon.
// Fonctions pures : les deux calculs sont faits ailleurs (mêmes fonctions d'agrégation, deux jeux de placements) ; ici seulement leur différence
// (brouillon − vigueur). Aide à la décision : un verdict n'est jamais appliqué, rien n'est écrit.

/** Différence `brouillon − vigueur` ; `null` quand l'une des deux valeurs est absente. */
const delta = (brouillon: number | null, vigueur: number | null): number | null => (brouillon === null || vigueur === null ? null : brouillon - vigueur)
const arrondi1 = (n: number): number => Math.round(n * 10) / 10

/** Écart d'une ligne budgétaire (capex, opex) : le montant planifié et le dépassement par rapport à la roadmap en vigueur. */
export type EcartLigneBudget = {
  /** Variation du montant planifié (positif : le brouillon coûte plus). */
  readonly montant: number
  /** Variation du dépassement d'enveloppe (« capex Digital +132 k€ (−40) » : −40) ; `null` sans enveloppe. */
  readonly depassement: number | null
}

export type EcartBudgetPortefeuille = {
  readonly portefeuille: string
  readonly capex: EcartLigneBudget
  readonly opex: EcartLigneBudget
}

export type EcartsBudgetBrouillon = {
  readonly global: { readonly capex: EcartLigneBudget; readonly opex: EcartLigneBudget; readonly total: number }
  readonly portefeuilles: readonly EcartBudgetPortefeuille[]
  /** Le brouillon change au moins un montant. */
  readonly modifie: boolean
}

const ligne = (b: { capex: number; ecartCapex: number | null }, v: { capex: number; ecartCapex: number | null }): EcartLigneBudget => ({
  montant: b.capex - v.capex, depassement: delta(b.ecartCapex, v.ecartCapex),
})

/** Écarts de budget (brouillon − vigueur), global et par portefeuille ; les portefeuilles absents d'un côté comptent pour zéro. */
export const ecartsBudgetBrouillon = (vigueur: BudgetRoadmap, brouillon: BudgetRoadmap): EcartsBudgetBrouillon => {
  const zero = { portefeuille: '', capex: 0, opex: 0, ecartCapex: null, ecartOpex: null } as const
  const codes = [...new Set([...brouillon.portefeuilles.map((p) => p.portefeuille), ...vigueur.portefeuilles.map((p) => p.portefeuille)])]
  const portefeuilles = codes.map((code): EcartBudgetPortefeuille => {
    const b = brouillon.portefeuilles.find((p) => p.portefeuille === code) ?? zero
    const v = vigueur.portefeuilles.find((p) => p.portefeuille === code) ?? zero
    return {
      portefeuille: code,
      capex: { montant: b.capex - v.capex, depassement: delta(b.ecartCapex, v.ecartCapex) },
      opex: { montant: b.opex - v.opex, depassement: delta(b.ecartOpex, v.ecartOpex) },
    }
  })
  const global = {
    capex: ligne(brouillon.global, vigueur.global),
    opex: { montant: brouillon.global.opex - vigueur.global.opex, depassement: delta(brouillon.global.ecartOpex, vigueur.global.ecartOpex) },
    total: brouillon.global.total - vigueur.global.total,
  }
  const modifie = global.total !== 0 || portefeuilles.some((p) => p.capex.montant !== 0 || p.opex.montant !== 0)
  return { global, portefeuilles, modifie }
}

export type EcartCapacitePortefeuille = {
  readonly portefeuille: string
  /** Variation du nombre de trimestres au-dessus de l'enveloppe (« 3 trimestres au-dessus (−1) » : −1). */
  readonly trimestresAuDessus: number
  readonly suiteAuDessus: number
  readonly besoinSoutenu: number
  /** Variation du plus grand dépassement d'un trimestre (développeurs). */
  readonly pic: number
  readonly verdictVigueur: VerdictVueCapacitaire
  readonly verdictBrouillon: VerdictVueCapacitaire
  /** Le verdict change (par exemple de « Allonger » à « Dans l'enveloppe »). */
  readonly verdictChange: boolean
}

export type EcartsCapaciteBrouillon = {
  readonly portefeuilles: readonly EcartCapacitePortefeuille[]
  readonly modifie: boolean
}

/** Écarts de capacité (brouillon − vigueur) portefeuille par portefeuille : jamais d'agrégat entre portefeuilles. */
export const ecartsCapaciteBrouillon = (vigueur: readonly PortefeuilleVueCapacitaire[], brouillon: readonly PortefeuilleVueCapacitaire[]): EcartsCapaciteBrouillon => {
  const portefeuilles = brouillon.flatMap((b): EcartCapacitePortefeuille[] => {
    const v = vigueur.find((p) => p.portefeuille === b.portefeuille)
    if (v === undefined) return []
    return [{
      portefeuille: b.portefeuille, trimestresAuDessus: b.trimestresAuDessus - v.trimestresAuDessus, suiteAuDessus: b.suiteAuDessus - v.suiteAuDessus,
      besoinSoutenu: b.besoinSoutenu - v.besoinSoutenu, pic: arrondi1(b.pic - v.pic), verdictVigueur: v.verdict, verdictBrouillon: b.verdict, verdictChange: b.verdict !== v.verdict,
    }]
  })
  const modifie = portefeuilles.some((p) => p.trimestresAuDessus !== 0 || p.suiteAuDessus !== 0 || p.besoinSoutenu !== 0 || p.pic !== 0 || p.verdictChange)
  return { portefeuilles, modifie }
}
