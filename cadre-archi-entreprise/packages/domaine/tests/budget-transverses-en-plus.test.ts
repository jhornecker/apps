import { describe, expect, it } from 'vitest'
import { composition, coutTotalAlloue, coutTotalDemande, facteurAlloue, ratiosComposition, sommePourcentagesTransverses, supplementTransverses } from '../src/budget-montants.ts'
import type { SousEnveloppe } from '../src/budget.ts'

const ligne = (montant: number, source: 'interne' | 'externe', nature: 'capex' | 'opex' = 'capex'): SousEnveloppe =>
  ({ libelle: null, montant, source, nature, lot: null }) as unknown as SousEnveloppe

// 160 interne + 240 externe, accompagnement 15 % = 36, base 436
const sous = [ligne(160, 'interne'), ligne(240, 'externe')]
const fonctions = [{ code: 'architecture', pourcentage: 6 }, { code: 'securite', pourcentage: 4 }]

describe('RG-BUD-23 transverses en plus', () => {
  it('somme des % avec surcharge', () => {
    expect(sommePourcentagesTransverses(fonctions, {})).toBe(10)
    expect(sommePourcentagesTransverses(fonctions, { architecture: 10 })).toBe(14)
  })
  it('case décochée : rien ne bouge', () => {
    expect(coutTotalDemande({ sousEnveloppes: sous }, 15, 10)).toBe(436)
    expect(supplementTransverses({ sousEnveloppes: sous }, 15, 10)).toBe(0)
  })
  it('case cochée : 10 % de (saisi + accompagnement)', () => {
    const i = { sousEnveloppes: sous, transversesEnPlus: true as const, coutTotalAlloue: null }
    expect(supplementTransverses(i, 15, 10)).toBeCloseTo(43.6)
    expect(coutTotalDemande(i, 15, 10)).toBeCloseTo(479.6)
    expect(coutTotalAlloue(i, 15, 10)).toBeCloseTo(479.6)
    expect(facteurAlloue(i, 15, 10)).toBe(1)
  })
  it('composition : interne et capex portent le supplément, la somme reste le coût total', () => {
    const c = composition(sous, 15, 10)
    expect(c.interne + c.externe + c.accompagnement).toBeCloseTo(479.6)
    expect(c.capex + c.opex).toBeCloseTo(479.6)
    const r = ratiosComposition({ sousEnveloppes: sous, transversesEnPlus: true as const }, 15, 10)
    expect(r.interne + r.externe + r.accompagnement).toBeCloseTo(1)
  })
  it('alloué figé : le facteur suit le nouveau demandé', () => {
    const i = { sousEnveloppes: sous, transversesEnPlus: true as const, coutTotalAlloue: 239.8 }
    expect(facteurAlloue(i, 15, 10)).toBeCloseTo(0.5)
  })
})
