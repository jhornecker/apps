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

/**
 * RG-BUD-01 : une ligne de build saisie sans lot (saisie globale du chiffrage) se rattache : au seul lot actif, sinon répartie sur les lots actifs au prorata de leurs durées
 * (à l'euro, la somme reste exacte). Les lignes déjà rattachées et les rallonges restent telles quelles ; sans lot actif, rien ne bouge.
 */
export const rattacherAuxLots = (
  sous: readonly SousEnveloppe[],
  lots: readonly { readonly id: string; readonly statut: string; readonly dureeTrimestres?: number | null | undefined }[],
): SousEnveloppe[] => {
  const actifs = lots.filter((l) => l.statut !== 'abandonne')
  if (actifs.length === 0) return [...sous]
  const poids = actifs.map((l) => l.dureeTrimestres ?? 1)
  const total = poids.reduce((a, b) => a + b, 0)
  return sous.flatMap((s) => {
    if (s.lot !== undefined || s.rallonge !== undefined) return [s]
    if (actifs.length === 1) return [{ ...s, lot: actifs[0]?.id as never }]
    let reste = s.montant
    return actifs.flatMap((l, k) => {
      const part = k === actifs.length - 1 ? reste : Math.round((s.montant * (poids[k] ?? 1)) / total)
      reste -= part
      return part > 0 ? [{ ...s, montant: part, lot: l.id as never }] : []
    })
  })
}
