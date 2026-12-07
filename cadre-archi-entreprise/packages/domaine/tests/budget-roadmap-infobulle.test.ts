import { describe, expect, it } from 'vitest'
import {
  barresCapacite, infobulleBudget, infobulleCapacite, legendeCampagne, segmentsBudget, segmentsCapacite, teinteDeRang, type InfobulleTrimestre, type LigneSource, type SegmentTrimestre,
} from '../src/index.ts'
import { entierEntre, mulberry32 } from './fixtures/alea.ts'

// Barres et infobulles par portefeuille (UX-E04-L6, RG-PAR-01 à 09), sur des lignes construites à la main puis 300 campagnes tirées au hasard.

const CODES = ['socle', 'digital', 'finance', 'data']
const horizon = (build: readonly number[], run: readonly number[] = [], etp: readonly number[] = []) =>
  Array.from({ length: 8 }, (_, k) => ({
    trimestre: `2027-T${String((k % 4) + 1)}`, dansExercice: k < 4, build: build[k] ?? 0, run: run[k] ?? 0, total: (build[k] ?? 0) + (run[k] ?? 0),
    chargeInterneEuros: 0, chargeInterneJh: 0, chargeInterneEtp: etp[k] ?? 0, transverses: [],
  }))
const ligne = (
  id: string, portefeuille: string | null, build: readonly number[], opts: { run?: readonly number[]; nature?: 'licences' | 'hebergement' | null; reliquat?: boolean; etp?: readonly number[]; externe?: number } = {},
): LigneSource => ({
  initiative: id as LigneSource['initiative'], titre: `Titre ${id}`, portefeuille, montants: { reliquatEngage: opts.reliquat ?? false },
  source: {
    run: opts.nature == null ? null : { annuel: 1, debut: 'demarrage', nature: opts.nature },
    sousEnveloppes: [{ libelle: null, montant: 1000 - (opts.externe ?? 0), nature: 'capex', source: 'interne' }, ...(opts.externe === undefined ? [] : [{ libelle: null, montant: opts.externe, nature: 'capex' as const, source: 'externe' as const }])],
  },
  ctx: { accompagnementExternePct: 15, tj: 700, joursProductifsTrimestre: 50 },
  horizon: horizon(build, opts.run, opts.etp),
})
const somme = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)

describe('scénario de l\'essai (T4 2027, 1 133 k€)', () => {
  // T4 = indice 3. Socle : INI-002 845 000 ; Digital : INI-001 258 000 ; INI-003 (Socle) : run hébergement 22 500 ; INI-004 (Finance) : run licences 7 500 ; Data vide.
  const lignes = [
    ligne('INI-001', 'digital', [0, 0, 0, 258_000]), ligne('INI-002', 'socle', [0, 0, 0, 845_000]),
    ligne('INI-003', 'socle', [0, 0, 0, 0], { run: [0, 0, 0, 22_500], nature: 'hebergement' }), ligne('INI-004', 'finance', [0, 0, 0, 0], { run: [0, 0, 0, 7_500], nature: 'licences' }),
  ]
  const i: InfobulleTrimestre = infobulleBudget(lignes, CODES, 3, 1_050_000)
  it('groupes triés du plus lourd au plus léger, ceux à 0 en fin dans l\'ordre de l\'exercice', () => {
    expect(i.groupes.map((g) => [g.portefeuille, g.valeur])).toEqual([['socle', 845_000], ['digital', 258_000], ['finance', 0], ['data', 0]])
    expect(i.groupes.map((g) => g.teinte)).toEqual([1, 2, 3, 4])
  })
  it('INI-003 n\'apparaît dans aucun groupe : son run est au global, par initiative et avec sa nature (plus fort reste, égalité par l\'ordre)', () => {
    expect(i.groupes.flatMap((g) => g.lignes.map((l) => l.initiative))).not.toContain('INI-003')
    const run = i.global.find((g) => g.cle === 'run_induit')
    expect(run).toMatchObject({ valeur: 30_000, compte: true })
    expect(run?.lignes.map((l) => [l.initiative, l.valeur, l.nature])).toEqual([['INI-003', 23_000, 'hebergement'], ['INI-004', 7_000, 'licences']])
  })
  it('total 1 133 k€, repère 1 050 k€, écart −83 k€, et Σ détail = total', () => {
    expect([i.total, i.reference, i.ecart]).toEqual([1_133_000, 1_050_000, 83_000])
    expect(somme(i.groupes.map((g) => g.valeur)) + somme(i.global.filter((g) => g.compte).map((g) => g.valeur))).toBe(i.total)
  })
  it('reliquat : compté dans le groupe de son portefeuille (reliquat: true) et dans le segment r-finance', () => {
    const avec = [...lignes, ligne('INI-005', 'finance', [0, 0, 0, 120_000], { reliquat: true })]
    const g = infobulleBudget(avec, CODES, 3, null).groupes.find((x) => x.portefeuille === 'finance')
    expect(g?.valeur).toBe(120_000)
    expect(g?.lignes).toEqual([expect.objectContaining({ initiative: 'INI-005', reliquat: true, valeur: 120_000 })])
    const seg = segmentsBudget(avec, CODES, 3)
    expect(seg.find((s) => s.cle === 'r-finance')?.valeur).toBe(120_000)
    expect(seg.find((s) => s.cle === 'p-finance')?.valeur).toBe(0)
    expect(seg.map((s) => s.cle)).toEqual(['p-socle', 'r-socle', 'p-digital', 'r-digital', 'p-finance', 'r-finance', 'p-data', 'r-data', 'run'])
    expect(infobulleBudget(avec, CODES, 3, null)).toMatchObject({ reference: null, ecart: null })
  })
  it('sans portefeuille : un groupe de plus, une teinte 0 ; un coût annexe reste sur la ligne de son initiative', () => {
    const avec = [...lignes, ligne('INI-006', null, [0, 0, 0, 50_000])]
    expect(infobulleBudget(avec, CODES, 3, null).groupes.find((g) => g.portefeuille === null)).toMatchObject({ valeur: 50_000, teinte: 0 })
    expect(segmentsBudget(avec, CODES, 3).map((s) => s.cle)).toContain('p-_')
    expect(legendeCampagne(avec, CODES)).toEqual([...CODES.map((c) => ({ portefeuille: c, teinte: teinteDeRang(CODES, c) })), { portefeuille: null, teinte: 0 }])
  })
  it('accompagnement de l\'externe : information, hors total', () => {
    const avec = [ligne('INI-007', 'digital', [0, 0, 0, 230_000], { externe: 500 })]
    const acc = infobulleBudget(avec, CODES, 3, null).global.find((g) => g.cle === 'accompagnement')
    expect(acc).toMatchObject({ compte: false })
    expect(acc?.valeur).toBeGreaterThan(0)
  })
})

describe('Capacitaire (ETP)', () => {
  const lignes = [ligne('INI-001', 'digital', [], { etp: [0, 0, 0, 6.234] }), ligne('INI-002', 'socle', [], { etp: [0, 0, 0, 14.5] }), ligne('INI-003', null, [], { etp: [0, 0, 0, 0.5] })]
  it('groupes, capacité, écart positif en dépassement (total − capacité) ; pool transverse au global, hors besoin', () => {
    const i = infobulleCapacite(lignes, CODES, 3, 22, [{ code: 'architecture', capaciteEtp: 2, charge: [0, 0, 0, 1.2] }])
    expect(i.groupes.map((g) => [g.portefeuille, g.valeur])).toEqual([['socle', 14.5], ['digital', 6.23], [null, 0.5], ['finance', 0], ['data', 0]])
    expect([i.total, i.reference, i.ecart, i.projete]).toEqual([21.23, 22, -0.77, null])
    expect(i.global).toEqual([{ cle: 'transverse', code: 'architecture', valeur: 1.2, compte: false, capacite: 2, lignes: [] }])
    expect(infobulleCapacite(lignes, CODES, 3, 20, []).ecart).toBe(1.23)
  })
  it('un segment par portefeuille ; dans l\'annuelle, un segment clair des projetées par portefeuille et leur part dans l\'infobulle (F18 Q2)', () => {
    expect(segmentsCapacite(lignes, CODES, 3).map((s) => s.cle)).toEqual(['p-socle', 'p-digital', 'p-finance', 'p-data', 'p-_'])
    expect(barresCapacite(lignes, CODES, ['a', 'b'] as never, null, [])).toHaveLength(2)
    const avec = [...lignes, { ...ligne('INI-009', 'digital', [], { etp: [0, 0, 0, 2] }), projetee: true }]
    const seg = segmentsCapacite(avec, CODES, 3, true)
    expect(seg.map((s) => s.cle)).toEqual(['p-socle', 'j-socle', 'p-digital', 'j-digital', 'p-finance', 'j-finance', 'p-data', 'j-data', 'p-_', 'j-_'])
    expect(seg.find((s) => s.cle === 'j-digital')).toMatchObject({ genre: 'projetees', valeur: 2 })
    expect(seg.find((s) => s.cle === 'p-digital')?.valeur).toBe(6.23)
    const i = infobulleCapacite(avec, CODES, 3, 22, [], true)
    expect([i.total, i.projete, i.ecart]).toEqual([23.23, 2, 1.23])
    expect(i.groupes.find((g) => g.portefeuille === 'digital')?.lignes.find((l) => l.initiative === 'INI-009')?.projetee).toBe(true)
  })
})

const aleatoire = (alea: () => number): LigneSource[] => {
  const n = entierEntre(alea, 1, 15)
  const nb = entierEntre(alea, 0, 7)
  return Array.from({ length: n }, (_, j) => {
    const ptf = alea() < 0.2 ? null : (nb === 0 ? null : `p${String(entierEntre(alea, 0, nb - 1))}`)
    const tire = (): number[] => Array.from({ length: 8 }, () => (alea() < 0.3 ? 0 : Math.round(alea() * 900_000)))
    return ligne(`INI-${String(100 + j)}`, ptf, tire(), {
      run: Array.from({ length: 8 }, () => Math.round((alea() - 0.3) * 60_000)), nature: alea() < 0.5 ? 'licences' : 'hebergement', reliquat: alea() < 0.2,
      etp: Array.from({ length: 8 }, () => Math.round(alea() * 3000) / 1000), externe: alea() < 0.5 ? Math.round(alea() * 500) : 0,
    })
  })
}

describe('invariants RG-PAR-08 et tri RG-PAR-07 (300 campagnes tirées)', () => {
  const alea = mulberry32(20_261_206)
  const campagnes = Array.from({ length: 300 }, () => {
    const lignes = aleatoire(alea)
    const nb = entierEntre(alea, 0, 7)
    return { lignes, codes: Array.from({ length: nb }, (_, j) => `p${String(j)}`) }
  })
  const unite = (u: 'budget' | 'etp') => (u === 'budget' ? 1000 : 0.01)
  const proche = (a: number, b: number, pas: number): boolean => Math.abs(a - b) < pas / 10
  const verifier = (i: InfobulleTrimestre, segments: readonly SegmentTrimestre[], codes: readonly string[], pas: number): void => {
    for (const g of i.groupes) expect(proche(somme(g.lignes.map((l) => l.valeur)), g.valeur, pas)).toBe(true)
    const run = i.global.find((x) => x.cle === 'run_induit')
    if (run !== undefined) expect(proche(somme(run.lignes.map((l) => l.valeur)), run.valeur, pas)).toBe(true)
    expect(proche(somme(i.groupes.map((g) => g.valeur)) + somme(i.global.filter((x) => x.compte).map((x) => x.valeur)), i.total, pas)).toBe(true)
    expect(proche(somme(segments.map((s) => s.valeur)), i.total, pas)).toBe(true)
    for (const g of i.groupes) {
      const code = g.portefeuille
      const ici = segments.filter((s) => s.genre !== 'run' && s.portefeuille === code)
      expect(proche(somme(ici.map((s) => s.valeur)), g.valeur, pas)).toBe(true)
    }
    // un groupe par portefeuille de l'exercice (et « sans portefeuille » en plus s'il a une ligne)
    expect(codes.every((c) => i.groupes.some((g) => g.portefeuille === c))).toBe(true)
    // tri : non nuls décroissants, puis les zéros dans l'ordre de l'exercice
    const nonNuls = i.groupes.filter((g) => g.valeur !== 0).map((g) => g.valeur)
    expect(nonNuls).toEqual([...nonNuls].sort((a, b) => b - a))
    const premierZero = i.groupes.findIndex((g) => g.valeur === 0)
    if (premierZero >= 0) expect(i.groupes.slice(premierZero).every((g) => g.valeur === 0)).toBe(true)
    for (const g of i.groupes) {
      const v = g.lignes.map((l) => l.valeur)
      expect(v).toEqual([...v].sort((a, b) => b - a))
    }
  }
  it('Budget : sommes et tri sur les huit trimestres', () => {
    for (const { lignes, codes } of campagnes) for (let k = 0; k < 8; k++) verifier(infobulleBudget(lignes, codes, k, 1_000_000), segmentsBudget(lignes, codes, k), codes, unite('budget'))
  })
  it('Capacitaire : sommes et tri sur les huit trimestres', () => {
    for (const { lignes, codes } of campagnes) {
      for (let k = 0; k < 8; k++) verifier(infobulleCapacite(lignes, codes, k, 10, []), segmentsCapacite(lignes, codes, k), codes, unite('etp'))
    }
  })
})

describe('teinte', () => {
  it('RG-PAR-01 : les segments ont la teinte du rang du portefeuille dans l\'exercice ; run et sans portefeuille : 0', () => {
    const seg = segmentsBudget([ligne('INI-001', 'finance', [1000]), ligne('INI-002', null, [1000])], CODES, 0)
    expect(seg.map((s) => [s.cle, s.teinte])).toEqual([['p-socle', 1], ['r-socle', 1], ['p-digital', 2], ['r-digital', 2], ['p-finance', 3], ['r-finance', 3], ['p-data', 4], ['r-data', 4], ['p-_', 0], ['r-_', 0], ['run', 0]])
  })
})

/** Table partagée avec `packages/front/tests/socle/teintes-portefeuille.test.ts` (le front n'importe pas le domaine) : la même règle des deux côtés (L6-6). */
describe('teinte d\'un portefeuille (RG-PAR-01)', () => {
  const codes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  const attendu = [['a', 1], ['b', 2], ['c', 3], ['f', 6], ['g', 1], ['h', 2], ['inconnu', 0]] as const
  it.each(attendu)('rang de %s : teinte %i', (code, teinte) => expect(teinteDeRang(codes, code)).toBe(teinte))
})
