import { describe, expect, it } from 'vitest'
import { agregerBudgetRoadmap, type EntreeBudgetRoadmap, type InitiativeBudgetee } from '../src/index.ts'

const FENETRE = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const ini = (id: string, portefeuille: string, build: number | null, runAnnuel: number, debut: string, duree: number, extra: Partial<InitiativeBudgetee> = {}): InitiativeBudgetee => ({
  id, titre: id, portefeuille, build, runAnnuel: build === null ? null : runAnnuel, estime: false, chargeJh: null, periode: { debut, duree }, ...extra,
})
const entree = (extra: Partial<EntreeBudgetRoadmap> = {}): EntreeBudgetRoadmap => ({
  initiatives: [ini('INI-001', 'digital', 1_200_000, 60_000, '2027-T1', 2, { chargeJh: 1400 })],
  portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, capex: 1_000_000, opex: 20_000 }], squads: { nombre: 4, dev: 16 } }],
  enveloppesGlobales: [{ exercice: 2027, capex: null, opex: null, revex: 600_000 }],
  debutMois: 1, exercice: 2027, trimestres: FENETRE, coutJourSquad: 700, ...extra,
})

describe('agregerBudgetRoadmap', () => {
  it('capex linéaire sur la période, opex dès le trimestre suivant, dépassement ligne par ligne', () => {
    const b = agregerBudgetRoadmap(entree())
    const p = b.portefeuilles[0]
    expect(p?.capex).toBe(1_200_000)
    expect(p?.opex).toBe(30_000)
    expect(p?.ecartCapex).toBe(200_000)
    expect(p?.depasseCapex).toBe(true)
    expect(p?.partCapex).toBeCloseTo(1.2)
    expect(p?.ecartOpex).toBe(10_000)
    expect(p?.depasseOpex).toBe(true)
    expect(p?.capexParTrimestre.map((m) => m.montant)).toEqual([600_000, 600_000, 0, 0, 0, 0, 0, 0])
    expect(p?.opexParTrimestre.map((m) => m.montant)).toEqual([0, 0, 15_000, 15_000, 15_000, 15_000, 15_000, 15_000])
    expect(p?.squads).toEqual({ nombre: 4, dev: 16 })
  })

  it('un opex dans la marge ne compense pas un dépassement de capex', () => {
    const b = agregerBudgetRoadmap(entree({ portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, capex: 1_000_000, opex: 1_000_000 }], squads: null }] }))
    expect(b.portefeuilles[0]).toMatchObject({ depasseCapex: true, depasseOpex: false })
    expect(b.global).toMatchObject({ depasseCapex: true, depasseOpex: false })
  })

  it('revex : global seulement, enveloppe globale ÷ 4 par trimestre, jamais par portefeuille', () => {
    const b = agregerBudgetRoadmap(entree())
    expect(b.global.revex).toBe(600_000)
    expect(b.global.revexParTrimestre.slice(0, 4).map((m) => m.montant)).toEqual([150_000, 150_000, 150_000, 150_000])
    expect(b.global.revexParTrimestre[4]?.montant).toBeNull()
    expect(b.global.total).toBe(1_200_000 + 30_000 + 600_000)
    expect(JSON.stringify(b.portefeuilles)).not.toContain('revex')
  })

  it('initiative à cheval sur deux exercices : capex au prorata des trimestres', () => {
    const e = entree({ initiatives: [ini('INI-001', 'digital', 400_000, 0, '2027-T4', 4)] })
    expect(agregerBudgetRoadmap(e).portefeuilles[0]?.capex).toBe(100_000)
    expect(agregerBudgetRoadmap({ ...e, exercice: 2028 }).portefeuilles[0]?.capex).toBe(300_000)
  })

  it('exercice fiscal à partir d\'avril : T2 2027 à T1 2028', () => {
    const b = agregerBudgetRoadmap(entree({ debutMois: 4, initiatives: [ini('INI-001', 'digital', 400_000, 0, '2027-T1', 4)] }))
    expect(b.portefeuilles[0]?.capex).toBe(300_000)
    expect(b.exercices).toEqual([2026, 2027, 2028])
  })

  it('sans enveloppe : ni dépassement ni jauge ; enveloppe globale = somme des enveloppes de portefeuille à défaut', () => {
    const sans = agregerBudgetRoadmap(entree({ portefeuilles: [{ code: 'digital', enveloppes: [], squads: null }], enveloppesGlobales: [] }))
    expect(sans.portefeuilles[0]).toMatchObject({ enveloppeCapex: null, ecartCapex: null, partCapex: null, depasseCapex: false })
    expect(sans.avecEnveloppes).toBe(false)
    const somme = agregerBudgetRoadmap(entree())
    expect(somme.global.enveloppe).toMatchObject({ capex: 1_000_000, opex: 20_000, revex: 600_000, total: 1_620_000 })
  })

  it('initiative sans coût : listée, absente des sommes ; coût sur 3 ans = build + 3 × run', () => {
    const b = agregerBudgetRoadmap(entree({ initiatives: [ini('INI-001', 'digital', 420_000, 60_000, '2027-T1', 4), ini('INI-002', 'digital', null, 0, '2027-T1', 2)] }))
    const p = b.portefeuilles[0]
    expect(p?.nonChiffrees).toBe(1)
    expect(p?.capex).toBe(420_000)
    expect(p?.initiatives.map((l) => [l.initiative, l.coutTroisAns, l.capexExercice])).toEqual([['INI-001', 600_000, 420_000], ['INI-002', null, null]])
    expect(p?.runAnnuel).toBe(60_000)
  })

  it('plusieurs portefeuilles : le global somme tout', () => {
    const b = agregerBudgetRoadmap(entree({
      initiatives: [ini('INI-001', 'digital', 400_000, 0, '2027-T1', 2), ini('INI-002', 'finance', 100_000, 0, '2027-T2', 1, { chargeJh: 300 })],
      portefeuilles: [{ code: 'digital', enveloppes: [], squads: null }, { code: 'finance', enveloppes: [], squads: null }],
    }))
    expect(b.global.capex).toBe(500_000)
    expect(b.global.capexParTrimestre.slice(0, 3).map((m) => m.montant)).toEqual([200_000, 300_000, 0])
    expect(b.global.chargeJh).toBe(300)
  })
})
