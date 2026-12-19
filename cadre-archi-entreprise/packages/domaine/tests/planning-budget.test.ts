import { describe, expect, it } from 'vitest'
import { repartirEnParts, vuePlanningBudget, type InitiativePlanningBudget } from '../src/index.ts'

const lot = (n: number, duree: number, extra: object = {}) => ({ id: `INI-020-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', liens: [], dureeTrimestres: duree, demarrage: null, equipe: null, livrables: null, ...extra })
const ligne = (lotId: string, montant: number, nature = 'capex', source = 'interne') => ({ libelle: null, montant, nature, source, lot: lotId })

const base = (extra: object = {}): InitiativePlanningBudget => ({
  id: 'INI-020', statut: 'qualification', demarrage: '2027-T3', dureeTrimestres: 4,
  lots: [lot(1, 1), lot(2, 2), lot(3, 1)] as never,
  sousEnveloppes: [ligne('INI-020-L1', 40_000), ligne('INI-020-L2', 60_000), ligne('INI-020-L2', 10_000, 'opex', 'externe'), ligne('INI-020-L3', 40_000)] as never,
  run: { annuel: 15_000, debut: 'livraison', nature: 'autre' }, coutTotalAlloue: null, campagneRetenue: null, consomme: [], ...extra,
})

describe('vue Planning et Budget par lot (RG-LOT-02, RG-BUD-01 à 04)', () => {
  it('le build est le cumul des lots, la période leur étendue, le run démarre après le dernier lot', () => {
    const v = vuePlanningBudget(base(), 15)
    expect(v.periode).toEqual({ debut: '2027-T3', fin: '2028-T2', duree: 4 })
    expect(v.build).toMatchObject({ capex: 141_500, opex: 10_000, total: 151_500, externe: 10_000, accompagnement: 1_500 })
    expect(v.run).toEqual({ annuel: 15_000, debut: '2028-T3' })
    expect(v.demande).toBe(166_500)
    expect(v.etat).toEqual({ demande: 166_500, retenu: null, consomme: 0, atterrissage: 166_500, releves: 0 })
  })

  it('la répartition suit les lots, à l\'euro, total exact', () => {
    const v = vuePlanningBudget(base(), 15)
    expect(v.repartition.map((r) => [r.trimestre, r.prevu, r.lots])).toEqual([['2027-T3', 40_000, ['INI-020-L1']], ['2027-T4', 35_750, ['INI-020-L2']], ['2028-T1', 35_750, ['INI-020-L2']], ['2028-T2', 40_000, ['INI-020-L3']]])
    expect(v.repartition.reduce((t, r) => t + r.prevu, 0)).toBe(v.build.total)
    expect(v.lots.reduce((t, l) => t + l.total, 0)).toBe(v.build.total)
    expect(v.parAnnee).toEqual({ '2027': 75_750, '2028': 75_750 })
    expect(repartirEnParts(100, 3)).toEqual([33, 33, 34])
  })

  it('un lot avant le démarrage est signalé ; retenu et consommé alimentent la ligne d\'état', () => {
    const avant = base({ lots: [lot(4, 2, { demarrage: '2027-T1' }), lot(1, 1)] as never, sousEnveloppes: [] })
    const v = vuePlanningBudget(avant, 15)
    expect(v.alertes).toContain('lot_avant_demarrage')
    const w = vuePlanningBudget(base({ campagneRetenue: 'CAM-1', coutTotalAlloue: 140_000, consomme: [{ trimestre: '2027-T3', euros: 30_000 }] }), 15)
    expect(w.etat).toEqual({ demande: 166_500, retenu: 140_000, consomme: 30_000, atterrissage: 140_000, releves: 1 })
    expect(w.repartition[0]?.consomme).toBe(30_000)
  })

  it('un lot par défaut seul reçoit tout le build, réparti à parts égales', () => {
    const seul = base({ lots: [lot(1, 4, { parDefaut: true })] as never, sousEnveloppes: [ligne('INI-020-L1', 150_000)] as never })
    const v = vuePlanningBudget(seul, 15)
    expect(v.repartition.map((r) => r.prevu)).toEqual([37_500, 37_500, 37_500, 37_500])
  })
})

describe('charge indicative par lot (RG-CHG-01)', () => {
  const tjm = { global: { interne: 600, externe: 900 }, portefeuilles: {}, equipes: { signaletique: { interne: 900, externe: null } } } as never
  it('budget interne ÷ TJ résolu, avec son origine, sur la durée du lot', () => {
    const i = base({ lots: [lot(1, 4, { equipe: 'gestion' }), lot(2, 2, { equipe: 'signaletique' })] as never, sousEnveloppes: [ligne('INI-020-L1', 130_000), ligne('INI-020-L2', 90_000)] as never })
    const v = vuePlanningBudget(i, 15, 8, { tjm, joursTrimestre: 52.5, portefeuille: null, equipeInitiative: null })
    expect(v.charge.map((c) => [c.lot, c.origineTj, c.tj, c.jours])).toEqual([['INI-020-L1', 'global', 600, 217], ['INI-020-L2', 'equipe', 900, 100]])
    expect(v.charge[0]?.etp).toBe(1)
  })
  it('sans exercice, aucune charge', () => {
    expect(vuePlanningBudget(base(), 15).charge).toEqual([])
  })
})
