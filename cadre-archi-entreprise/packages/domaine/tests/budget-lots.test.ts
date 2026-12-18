import { describe, expect, it } from 'vitest'
import { budgetDuLot, buildDeInitiative, lotBudgete, type SousEnveloppe } from '../src/index.ts'

const L1 = 'INI-020-L1' as never
const L2 = 'INI-020-L2' as never
const L3 = 'INI-020-L3' as never
const ligne = (lot: unknown, montant: number, nature: 'capex' | 'opex' = 'capex', source: 'interne' | 'externe' = 'interne'): SousEnveloppe => ({ libelle: null, montant, nature, source, lot: lot as never })

describe('budget d’un lot et build de l’initiative (RG-BUD-01)', () => {
  const sous = [ligne(L1, 40), ligne(L2, 40), ligne(L2, 10, 'opex'), ligne(L2, 20, 'capex', 'externe'), ligne(L3, 40)]
  const lots = [L1, L2, L3].map((id) => ({ id, statut: 'planifie' }))

  it('le budget d’un lot est la somme de ses lignes : capex, opex, total, dont externe', () => {
    expect(budgetDuLot(sous, { id: L2 })).toEqual({ capex: 60, opex: 10, total: 70, externe: 20, interne: 50, rattache: true })
  })
  it('le build est le cumul des lots : 150 (cas de la maquette)', () => {
    expect(buildDeInitiative({ lots, sousEnveloppes: sous })).toMatchObject({ montant: 150, origine: 'lots', lotsSansBudget: 0 })
  })
  it('un lot abandonné sort du build', () => {
    const abandonne = [{ id: L1, statut: 'planifie' }, { id: L2, statut: 'abandonne' }, { id: L3, statut: 'planifie' }]
    expect(buildDeInitiative({ lots: abandonne, sousEnveloppes: sous }).montant).toBe(80)
  })
  it('un lot sans ligne ni ancien montant n’est pas budgété ; l’ancien montant sert de pont', () => {
    expect(lotBudgete(sous, { id: 'INI-020-L9' })).toBe(false)
    expect(budgetDuLot([], { id: L1, budget: 90 })).toMatchObject({ total: 90, interne: 90, rattache: false })
  })
})
