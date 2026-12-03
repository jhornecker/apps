import { describe, expect, it } from 'vitest'
import { ecartsBudgetBrouillon, ecartsCapaciteBrouillon, type BudgetRoadmap, type PortefeuilleVueCapacitaire } from '../src/index.ts'

const budget = (capex: number, ecartCapex: number | null): BudgetRoadmap => ({
  exercice: 2027, exercices: [2027], debutExerciceMois: 1, trimestres: [], avecEnveloppes: true,
  global: { capex, opex: 10, total: capex + 10, ecartCapex, ecartOpex: null },
  portefeuilles: [{ portefeuille: 'digital', capex, opex: 10, ecartCapex, ecartOpex: null }],
} as unknown as BudgetRoadmap)

const cap = (auDessus: number, suite: number, verdict: PortefeuilleVueCapacitaire['verdict'], pic = 0): PortefeuilleVueCapacitaire => ({
  portefeuille: 'digital', trimestresAuDessus: auDessus, suiteAuDessus: suite, besoinSoutenu: 10, pic, verdict,
} as unknown as PortefeuilleVueCapacitaire)

describe('ecartsBudgetBrouillon', () => {
  it('rend brouillon − vigueur, montant et dépassement', () => {
    const e = ecartsBudgetBrouillon(budget(1_000_000, 132_000), budget(960_000, 92_000))
    expect(e.global.capex).toEqual({ montant: -40_000, depassement: -40_000 })
    expect(e.global.total).toBe(-40_000)
    expect(e.portefeuilles[0]?.capex).toEqual({ montant: -40_000, depassement: -40_000 })
    expect(e.modifie).toBe(true)
  })
  it('sans enveloppe : dépassement nul ; identique : non modifié', () => {
    const e = ecartsBudgetBrouillon(budget(100, null), budget(100, null))
    expect(e.portefeuilles[0]?.capex.depassement).toBeNull()
    expect(e.modifie).toBe(false)
  })
  it('portefeuille absent d\'un côté : compté pour zéro', () => {
    const vide = { ...budget(0, null), portefeuilles: [] } as unknown as BudgetRoadmap
    expect(ecartsBudgetBrouillon(vide, budget(50, null)).portefeuilles[0]?.capex.montant).toBe(50)
  })
})

describe('ecartsCapaciteBrouillon', () => {
  it('trimestres au-dessus et verdict, portefeuille par portefeuille', () => {
    const e = ecartsCapaciteBrouillon([cap(3, 3, 'staffer_ou_supprimer', 13)], [cap(2, 2, 'a_arbitrer', 9)])
    expect(e.portefeuilles[0]).toMatchObject({ trimestresAuDessus: -1, suiteAuDessus: -1, pic: -4, verdictVigueur: 'staffer_ou_supprimer', verdictBrouillon: 'a_arbitrer', verdictChange: true })
    expect(e.modifie).toBe(true)
  })
  it('identique : non modifié ; portefeuille absent de la vigueur : ignoré', () => {
    expect(ecartsCapaciteBrouillon([cap(1, 1, 'allonger')], [cap(1, 1, 'allonger')]).modifie).toBe(false)
    expect(ecartsCapaciteBrouillon([], [cap(1, 1, 'allonger')]).portefeuilles).toEqual([])
  })
})
