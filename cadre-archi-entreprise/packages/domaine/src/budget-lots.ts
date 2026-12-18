import type { SousEnveloppe } from './budget.ts'

// Budget d'un lot (UX-E40, LLD `docs/lld/planning-budget-lots.md` § 3.3, RG-BUD-01). Aucun champ stocké sur le lot : c'est la somme des sous-enveloppes qui lui sont rattachées.
// Pont de migration : tant qu'un lot porte l'ancien `budget` (montant simple) et qu'aucune sous-enveloppe ne lui est rattachée, ce montant tient lieu de budget (capex, interne).

export type BudgetDuLot = {
  readonly capex: number
  readonly opex: number
  readonly total: number
  readonly externe: number
  readonly interne: number
  /** Vrai quand au moins une sous-enveloppe est rattachée au lot (le budget vient alors des sous-enveloppes, jamais de l'ancien montant). */
  readonly rattache: boolean
}

type LotBudgetable = { readonly id: string; readonly budget?: number | null | undefined }

export const budgetDuLot = (sousEnveloppes: readonly SousEnveloppe[], lot: LotBudgetable): BudgetDuLot => {
  const lignes = sousEnveloppes.filter((s) => s.lot === lot.id)
  if (lignes.length === 0) {
    const m = lot.budget ?? 0
    return { capex: m, opex: 0, total: m, externe: 0, interne: m, rattache: false }
  }
  const somme = (f: (s: SousEnveloppe) => boolean): number => lignes.filter(f).reduce((t, s) => t + s.montant, 0)
  const total = somme(() => true)
  const externe = somme((s) => s.source === 'externe')
  return { capex: somme((s) => s.nature === 'capex'), opex: somme((s) => s.nature === 'opex'), total, externe, interne: total - externe, rattache: true }
}

/** Vrai quand le lot a un budget connu : des sous-enveloppes rattachées, ou l'ancien montant. */
export const lotBudgete = (sousEnveloppes: readonly SousEnveloppe[], lot: LotBudgetable): boolean =>
  sousEnveloppes.some((s) => s.lot === lot.id) || (lot.budget !== null && lot.budget !== undefined)
