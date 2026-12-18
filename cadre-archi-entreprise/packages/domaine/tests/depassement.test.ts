import { describe, expect, it } from 'vitest'
import { appliquerAjustements, evaluerDepassement, seuilsDepassement, SousEnveloppe } from '../src/index.ts'

const l = (montant: number, lot: string, source: 'interne' | 'externe' = 'interne') => SousEnveloppe.parse({ montant, lot, source })

describe('seuils de dépassement', () => {
  it('rien de réglé : 10 % ; un seul réglé : celui-là', () => {
    expect(seuilsDepassement(undefined)).toEqual({ keur: null, pct: 10 })
    expect(seuilsDepassement({ seuil_depassement_keur: 20 })).toEqual({ keur: 20, pct: null })
    expect(seuilsDepassement({ seuil_depassement_pct: 5 })).toEqual({ keur: null, pct: 5 })
  })
  it('exemple du porteur : 20 k€ et 10 %, base 20 k€, écart 15 k€ : comité', () => {
    const d = evaluerDepassement(20_000, 35_000, { keur: 20, pct: 10 })
    expect(d).toMatchObject({ ecart: 15_000, direct: false, bloquant: 'pct', plafondKeur: 20_000, plafondPct: 2_000 })
  })
  it('les deux réglés : direct seulement si les deux sont respectés', () => {
    expect(evaluerDepassement(500_000, 530_000, { keur: 20, pct: 10 }).bloquant).toBe('keur')
    expect(evaluerDepassement(100_000, 108_000, { keur: 20, pct: 10 }).direct).toBe(true)
    expect(evaluerDepassement(100_000, 130_000, { keur: 20, pct: 10 }).bloquant).toBe('les_deux')
  })
  it('un seul seuil réglé suffit ; une baisse est toujours directe', () => {
    expect(evaluerDepassement(100_000, 119_000, { keur: 20, pct: null }).direct).toBe(true)
    expect(evaluerDepassement(100_000, 121_000, { keur: 20, pct: null }).direct).toBe(false)
    expect(evaluerDepassement(100_000, 10_000, { keur: 0, pct: 0 })).toMatchObject({ direct: true, bloquant: null })
  })
})

describe('ajustement des lots', () => {
  const lots = new Set(['INI-001-L1', 'INI-001-L2'])
  it('hausse sur la plus grosse ligne interne, ligne neuve si le lot est vide', () => {
    const r = appliquerAjustements([l(100, 'INI-001-L1', 'externe'), l(50, 'INI-001-L1')], lots, [{ lot: 'INI-001-L1', delta: 30 }, { lot: 'INI-001-L2', delta: 10 }])
    expect(Array.isArray(r) && r.map((s) => [s.lot, s.montant])).toEqual([['INI-001-L1', 100], ['INI-001-L1', 80], ['INI-001-L2', 10]])
  })
  it('baisse prélevée sans passer sous zéro ; refusée au-delà du budget', () => {
    const r = appliquerAjustements([l(100, 'INI-001-L1'), l(50, 'INI-001-L1')], lots, [{ lot: 'INI-001-L1', delta: -120 }])
    expect(Array.isArray(r) && r.map((s) => s.montant)).toEqual([30])
    expect(appliquerAjustements([l(10, 'INI-001-L1')], lots, [{ lot: 'INI-001-L1', delta: -11 }])).toEqual({ erreur: 'baisse_superieure_au_budget', lot: 'INI-001-L1' })
    expect(appliquerAjustements([], lots, [{ lot: 'INI-001-L9', delta: 1 }])).toEqual({ erreur: 'lot_inconnu', lot: 'INI-001-L9' })
  })
})
