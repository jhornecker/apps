import { formaterMontant } from '~/utils/budget'
import type { BudgetRoadmapApi } from '~/utils/budget-roadmap'
import type { VerdictVueApi, VueCapacitaireTrimestreApi } from '~/utils/capacite-trimestre'

/**
 * Budget et capacité de la roadmap en brouillon (UX-E03-F05), tels que `GET /budget/roadmap/brouillon` les rend : le calcul du brouillon (mêmes
 * formes que le budget et la vue capacitaire de la roadmap) et ses écarts avec la roadmap en vigueur. Le serveur recalcule tout à chaque geste ;
 * ici, seulement de la mise en forme. Aide à la décision : rien ne s'applique, l'arbitrage reste le geste de l'architecte sur la roadmap.
 */
export type EcartLigneBudgetApi = { montant: number; depassement: number | null }
export type EcartsBudgetApi = {
  global: { capex: EcartLigneBudgetApi; opex: EcartLigneBudgetApi; total: number }
  portefeuilles: readonly { portefeuille: string; capex: EcartLigneBudgetApi; opex: EcartLigneBudgetApi }[]
  modifie: boolean
}
export type EcartCapaciteApi = {
  portefeuille: string; trimestresAuDessus: number; suiteAuDessus: number; besoinSoutenu: number; pic: number
  verdictVigueur: VerdictVueApi; verdictBrouillon: VerdictVueApi; verdictChange: boolean
}
export type BudgetCapaciteBrouillonApi = {
  nom: string
  budget: { brouillon: BudgetRoadmapApi; ecarts: EcartsBudgetApi }
  capacite: { brouillon: VueCapacitaireTrimestreApi; ecarts: { portefeuilles: readonly EcartCapaciteApi[]; modifie: boolean } } | null
} | null

/** Écart signé d'un montant (« +132 k€ », « −40 k€ », « 0 k€ »). */
export const montantSigne = (v: number, devise = 'EUR', langue = 'fr'): string => (v > 0 ? `+${formaterMontant(v, devise, langue)}` : formaterMontant(v, devise, langue))

/** Écart signé d'un nombre entier (« +1 », « −1 », « 0 »). */
export const nombreSigne = (v: number): string => (v > 0 ? `+${String(v)}` : v < 0 ? `−${String(Math.abs(v))}` : '0')

export type LigneEcartBudget = {
  readonly cle: string
  readonly portefeuille: string
  readonly ligne: 'capex' | 'opex'
  /** Le portefeuille dépasse son enveloppe dans le brouillon. */
  readonly depasse: boolean
  /** Part de l'écart en dépassement (ou montant planifié quand il n'y a pas d'enveloppe) : « +132 k€ ». */
  readonly valeur: string
  /** Variation par rapport à la roadmap en vigueur : « −40 k€ ». */
  readonly variation: string
  /** Une enveloppe est saisie pour cette ligne. */
  readonly avecEnveloppe: boolean
}

/** Lignes d'écart de budget à montrer : celles dont le montant a bougé (capex et opex de chaque portefeuille). */
export const lignesEcartBudget = (d: NonNullable<BudgetCapaciteBrouillonApi>, devise: string, langue = 'fr'): readonly LigneEcartBudget[] =>
  d.budget.ecarts.portefeuilles.flatMap((e) => {
    const p = d.budget.brouillon.portefeuilles.find((x) => x.portefeuille === e.portefeuille)
    if (p === undefined) return []
    return (['capex', 'opex'] as const).flatMap((ligne) => {
      const ecart = e[ligne]
      if (ecart.montant === 0 && (ecart.depassement ?? 0) === 0) return []
      const enveloppe = ligne === 'capex' ? p.enveloppeCapex : p.enveloppeOpex
      const depassement = ligne === 'capex' ? p.ecartCapex : p.ecartOpex
      const depasse = ligne === 'capex' ? p.depasseCapex : p.depasseOpex
      const avecEnveloppe = enveloppe !== null && depassement !== null
      return [{
        cle: `${e.portefeuille}-${ligne}`, portefeuille: e.portefeuille, ligne, depasse, avecEnveloppe,
        valeur: avecEnveloppe ? montantSigne(depassement, devise, langue) : formaterMontant(ligne === 'capex' ? p.capex : p.opex, devise, langue),
        variation: montantSigne(avecEnveloppe ? (ecart.depassement ?? ecart.montant) : ecart.montant, devise, langue),
      }]
    })
  })
