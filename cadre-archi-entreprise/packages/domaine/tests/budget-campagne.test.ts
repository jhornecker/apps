import { describe, expect, it } from 'vitest'
import {
  capaciteGlobale, capaciteParPortefeuille, Exercice, lignesEnveloppes, perimetre, reserveEtAlerte, syntheseCampagne, totauxCampagne, type LigneCampagne,
} from '../src/index.ts'
import { capacites2027, EQUIPES_2027, exercice2027, initiatives2027, lignesCampagne, syntheseDe } from './fixtures/campagne-2027.ts'

// RG-CAD-01 à 06 (UX-E04-F08) sur la fixture de la démonstration, en K€ (valeurs du LLD § 4).
const ke = (n: number | null): number | null => (n === null ? null : Math.round(n / 10) / 100)
const e = exercice2027()
const lignes = lignesCampagne()
const synthese = syntheseDe(e, lignes)
const campagne = syntheseCampagne(e, synthese, lignes, capacites2027())

describe('RG-CAD-01 : périmètre', () => {
  it('2 reliquats, 18 nouvelles, 5 datées + INI-003 (6 datées)', () => {
    const p = perimetre(lignes)
    expect(p.retenues).toHaveLength(20)
    expect(p.reliquats.map((l) => l.initiative)).toEqual(['INI-101', 'INI-102'])
    expect(p.nouvelles).toHaveLength(18)
    expect(p.datees.map((l) => l.initiative).sort()).toEqual(['INI-001', 'INI-003', 'INI-006', 'INI-009', 'INI-014', 'INI-016'])
  })

  it('une non retenue et une initiative hors campagne sont hors de tous les totaux', () => {
    const l = lignes.map((x) => (x.initiative === 'INI-001' ? { ...x, montants: { ...x.montants, statutBudget: 'non_retenue' as const } } : x.initiative === 'INI-002' ? { ...x, montants: { ...x.montants, dansLaCampagne: false } } : x))
    const p = perimetre(l)
    expect(p.retenues.map((x) => x.initiative)).not.toContain('INI-001')
    expect(p.retenues.map((x) => x.initiative)).not.toContain('INI-002')
    expect(totauxCampagne(l, synthese).avecAPlacer).toBeLessThan(totauxCampagne(lignes, synthese).avecAPlacer - 400_000)
  })
})

describe('RG-CAD-02 : totaux', () => {
  it('enveloppe, disponible et reliquats repris de F01 ; ferme, avec à placer, provisoire, écarts, report', () => {
    expect(ke(campagne.enveloppe)).toBe(7200)
    expect(ke(campagne.fraisStructure)).toBe(1500)
    expect(ke(campagne.runExistant)).toBe(2600)
    expect(ke(campagne.reliquats)).toBe(895)
    expect(ke(campagne.disponible)).toBe(2205)
    expect(ke(campagne.ferme)).toBe(2225.75)
    expect(ke(campagne.avecAPlacer)).toBe(5076.25)
    expect(ke(campagne.provisoire)).toBe(2850.5)
    expect(ke(campagne.ecart)).toBe(-2871.25)
    expect(ke(campagne.ecartFerme)).toBe(-20.75)
    expect(ke(campagne.report)).toBe(994.5)
  })

  it('enveloppe non saisie : disponible et écarts nuls', () => {
    const sans = Exercice.parse({ ...e, enveloppe: null })
    const s = syntheseCampagne(sans, syntheseDe(sans, lignes), lignes)
    expect([s.enveloppe, s.disponible, s.ecart, s.ecartFerme, s.reserve]).toEqual([null, null, null, null, null])
    expect(s.alertes).toEqual([])
  })
})

describe('RG-CAD-03 : réserve et alerte', () => {
  it('Σ enveloppes 1 900, réserve 305, aucune alerte', () => {
    expect(ke(campagne.sommeEnveloppes)).toBe(1900)
    expect(ke(campagne.reserve)).toBe(305)
    expect(campagne.alertes).toEqual([])
  })

  it('somme des enveloppes portée à 2 300 : réserve négative et alerte', () => {
    const grosse = Exercice.parse({ ...e, portefeuilles: e.portefeuilles.map((p) => (p.portefeuille === 'digital' ? { ...p, enveloppe: 1_300_000 } : p)) })
    const r = reserveEtAlerte(syntheseDe(grosse, lignes))
    expect(r.sommeEnveloppes).toBe(2_300_000)
    expect(r.reserve).toBe(-95_000)
    expect(r.alertes).toEqual(['enveloppes_superieures_au_disponible'])
  })
})

describe('RG-CAD-04 : une ligne par enveloppe', () => {
  const ligne = (code: string | null) => campagne.portefeuilles.find((l) => l.portefeuille === code)
  it('totaux par portefeuille de la démonstration', () => {
    const attendu: Record<string, [number, number, number, number, number, number]> = {
      digital: [900, 2134.25, 651.75, 1482.5, 437.5, -1234.25],
      finance: [400, 823.25, 320, 503.25, 0, -423.25],
      data: [600, 1275, 850, 425, 347, -675],
      socle: [305, 843.75, 404, 439.75, 210, -538.75],
    }
    for (const [code, [ref, tot, ferme, prov, rep, ecart]] of Object.entries(attendu)) {
      const l = ligne(code)
      expect([ke(l?.reference ?? null), ke(l?.total ?? null), ke(l?.ferme ?? null), ke(l?.provisoire ?? null), ke(l?.report ?? null), ke(l?.ecart ?? null)]).toEqual([ref, tot, ferme, prov, rep, ecart])
    }
    expect(ligne('socle')?.surReserve).toBe(true)
    expect(ligne('digital')?.surReserve).toBe(false)
  })

  it('invariant : Σ total = avec à placer, Σ report = report, ordre de l\'exercice', () => {
    const l = campagne.portefeuilles
    expect(l.reduce((a, x) => a + x.total, 0)).toBeCloseTo(campagne.avecAPlacer, 6)
    expect(l.reduce((a, x) => a + x.report, 0)).toBeCloseTo(campagne.report, 6)
    expect(l.map((x) => x.portefeuille)).toEqual(['digital', 'finance', 'data', 'socle'])
  })

  it('une retenue sans portefeuille : ligne nulle (référence réserve), comptée dans le global', () => {
    const sans = initiatives2027().map((i) => (i.id === 'INI-004' ? { ...i, portefeuille: null } : i))
    const l = lignesCampagne(e, sans)
    const lignesE = lignesEnveloppes(l, syntheseDe(e, l))
    const nulle = lignesE.find((x) => x.portefeuille === null)
    expect(nulle).toBeDefined()
    expect(nulle?.surReserve).toBe(true)
    expect(nulle?.reference).toBe(305_000)
    expect(lignesE.reduce((a, x) => a + x.total, 0)).toBeCloseTo(totauxCampagne(l, syntheseDe(e, l)).avecAPlacer, 6)
  })
})

describe('RG-CAD-05 et 06 : capacité en ETP, sans compensation', () => {
  const global = campagne.capacite ?? []
  const parPtf = (code: string) => campagne.portefeuilles.find((l) => l.portefeuille === code)?.capacite ?? []
  const etp = (c: readonly { etpDatees: number; etpTous: number }[]) => c.map((x) => [Math.round(x.etpDatees * 100) / 100, Math.round(x.etpTous * 100) / 100])

  it('ETP datées (et tous) par trimestre et par portefeuille', () => {
    expect(etp(parPtf('digital'))).toEqual([[10.21, 10.21], [11.61, 20.11], [1.4, 9.9], [0, 6.36]])
    expect(etp(parPtf('finance'))).toEqual([[5.33, 5.33], [5.33, 7.33], [2.05, 4.04], [0, 0]])
    expect(etp(parPtf('data'))).toEqual([[3.31, 3.31], [3.31, 6.23], [3.31, 6.23], [3.31, 8.1]])
    expect(etp(parPtf('socle'))).toEqual([[4.75, 4.75], [2.18, 4.55], [2.18, 6.27], [0, 3.76]])
  })

  it('FIN dépasse en T1 et T2 (capacité 4) ; les autres non', () => {
    expect(parPtf('finance').map((c) => c.depasse)).toEqual([true, true, false, false])
    expect(parPtf('finance').map((c) => c.capaciteEtp)).toEqual([4, 4, 4, 4])
    expect(parPtf('digital').some((c) => c.depasse)).toBe(false)
  })

  it('global : capacité 26, T1 23,61 ≤ 26 mais FIN dépasse : signalé, aucune compensation', () => {
    expect(global.map((c) => c.capaciteEtp)).toEqual([26, 26, 26, 26])
    expect(etp(global).map(([datees]) => datees)).toEqual([23.61, 22.44, 8.94, 3.31])
    expect(global[0]?.depasse).toBe(true)
    expect(global[0]?.portefeuillesEnDepassement).toEqual(['finance'])
    expect(global[1]?.portefeuillesEnDepassement).toEqual(['finance'])
    expect(global[2]?.depasse).toBe(false)
    expect(global[2]?.portefeuillesEnDepassement).toEqual([])
  })

  it('portefeuille sans équipe : capacité nulle, jamais dépassée', () => {
    const c = capaciteParPortefeuille(lignes, capacites2027(EQUIPES_2027.filter((q) => q.portefeuille !== 'finance')), 'finance', campagne.trimestres)
    expect(c.every((x) => x.capaciteEtp === null && !x.depasse)).toBe(true)
  })

  it('capacité par trimestre : une équipe qui arrive en T3 relève la capacité à partir de T3 seulement', () => {
    const renfort = [...EQUIPES_2027, { code: 'fin_renfort', libelle: 'Renfort', portefeuille: 'finance', personnes: 2, active: true, debut: '2027-T3' }]
    const c = capaciteParPortefeuille(lignes, capacites2027(renfort), 'finance', campagne.trimestres)
    expect(c.map((x) => x.capaciteEtp)).toEqual([4, 4, 6, 6])
  })

  it('global seul : le total dépasse sans qu\'aucun portefeuille ne dépasse', () => {
    const t = campagne.trimestres
    const par = new Map([['a', [{ trimestre: t[0] ?? '', etpDatees: 6, etpTous: 6, capaciteEtp: 5, depasse: false, portefeuillesEnDepassement: [] }, ...[1, 2, 3].map((k) => ({ trimestre: t[k] ?? '', etpDatees: 0, etpTous: 0, capaciteEtp: 5, depasse: false, portefeuillesEnDepassement: [] }))]]])
    const g = capaciteGlobale(par, (p) => (p === null ? 5 : null), t)
    expect(g[0]?.depasse).toBe(true)
    expect(g[0]?.portefeuillesEnDepassement).toEqual([])
  })
})

describe('lignes de campagne', () => {
  it('le type LigneCampagne accepte une ligne de la fixture', () => {
    const l: LigneCampagne | undefined = lignes[0]
    expect(l?.initiative).toBe('INI-101')
  })
})
