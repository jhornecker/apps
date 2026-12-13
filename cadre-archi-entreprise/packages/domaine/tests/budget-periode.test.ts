import { describe, expect, it } from 'vitest'
import {
  arrondirEtp, atterrissageExercice, atterrissagePortefeuille, baseReevaluee, baseTrimestre, etpArrondis, estTraite, lignePeriode, passeAvant, repereTrimestre, syntheseDeCampagne,
  synthesesDeCampagnes, type CadrePeriode, type ExerciceId, type IniId, type LignePeriode, type MontantsInitiative, type PeriodeCampagne,
} from '../src/index.ts'

// UX-E04-F13 : calculs de période (RG-PER-01 à 13, Q1 à Q6). Exemple de la maquette, montants fictifs en K€ (× 1 000 ici).
const K = 1_000
type Campagnes = CadrePeriode['exercice']['campagnes']
const ptf = (portefeuille: string, enveloppe: number | null) => ({ portefeuille, enveloppe: enveloppe === null ? null : enveloppe * K, tj: null })
const cadre = (campagnes: Campagnes, p: Partial<CadrePeriode> = {}, portefeuilles = [ptf('dig', 4000), ptf('fin', 2400), ptf('dat', 2400)], debutMois: CadrePeriode['exercice']['debutMois'] = 1): CadrePeriode => ({
  exercice: { id: 'EXE-2027' as ExerciceId, annee: 2027, debutMois, portefeuilles: portefeuilles as CadrePeriode['exercice']['portefeuilles'], campagnes },
  disponible: 10_000 * K, reserve: 1_200 * K, runExistant: 7_500 * K, bilans: {}, ...p,
})
const campagne = (periode: PeriodeCampagne, portefeuilles: string[], etat: 'en_cours' | 'cloturee' = 'en_cours') => ({ periode, portefeuilles, etat, cloture: null })
const DEPART: Campagnes = [campagne('annuelle', []), campagne('t1', ['dig', 'dat']), campagne('s1', ['fin'])]
const ligne = (initiative: string, portefeuille: string | null, conso: number[], p: Partial<LignePeriode> = {}): LignePeriode => ({
  initiative: initiative as IniId, portefeuille, retenue: true, finale: false, nonRetenue: false, projetee: false, reliquat: false, consommation: conso.map((x) => x * K), reliquatTrimestre: [0, 0, 0, 0],
  runTrimestre: [0, 0, 0, 0], montantExercice: conso.reduce((a, b) => a + b, 0) * K, runExercice: 0, capexTrimestre: [0, 0, 0, 0], capexExercice: 0, ...p,
})
const LIGNES: LignePeriode[] = [
  ligne('INI-001', 'dig', [600, 600, 600, 600]),
  ligne('INI-012', 'dig', [450, 450, 0, 0]),
  ligne('INI-018', 'dig', [0, 0, 130, 130]),
  ligne('INI-006', 'dat', [700, 700, 0, 0]),
  ligne('INI-015', 'dat', [0, 200, 200, 0]),
  ligne('INI-009', 'fin', [400, 400, 400, 400]),
  ligne('INI-020', 'dat', [0, 150, 150, 150], { retenue: false, projetee: true }),
  ligne('INI-022', 'fin', [0, 0, 150, 150], { retenue: false, projetee: true }),
  ligne('INI-024', 'dig', [0, 0, 0, 210], { retenue: false, projetee: true }),
]
const kE = (v: number | null | undefined) => (v === null || v === undefined ? v : Math.round((v / K) * 100) / 100)

describe('synthèse des campagnes (RG-PER-03, 04, 06, 07)', () => {
  const c = cadre(DEPART)
  it('T1 : base 1 600, retenu 1 750, écart +150', () => {
    const s = syntheseDeCampagne(c, LIGNES, 't1')
    expect(s).toMatchObject({ campagne: 'EXE-2027-T1', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T1'], annuelle: null })
    expect([kE(s?.base), kE(s?.retenu), kE(s?.ecart)]).toEqual([1600, 1750, 150])
    expect(s?.portefeuilles.map((p) => [p.portefeuille, kE(p.base), kE(p.retenu)])).toEqual([['dig', 1000, 1050], ['dat', 600, 700]])
  })
  it('S1 : base 1 200, retenu 800, écart −400', () => {
    const s = syntheseDeCampagne(c, LIGNES, 's1')
    expect([kE(s?.base), kE(s?.retenu), kE(s?.ecart)]).toEqual([1200, 800, -400])
    expect(s?.trimestres).toEqual(['2027-T1', '2027-T2'])
  })
  it('annuelle : base = disponible, retenu 7 920 (6 960 retenues + 960 projetées), reste à affecter 2 080', () => {
    const s = syntheseDeCampagne(c, LIGNES, 'annuelle')
    expect([kE(s?.base), kE(s?.retenu), kE(s?.ecart)]).toEqual([10_000, 7920, -2080])
    expect(s?.annuelle).toEqual({ retenu: 6_960 * K, projete: 960 * K, resteAAffecter: 2_080 * K, run: { existant: 7_500 * K, nouveau: 0, annee: 7_500 * K } })
    expect(s?.portefeuilles.map((p) => p.portefeuille)).toEqual(['dig', 'fin', 'dat'])
  })
  it('campagne absente : undefined ; toutes les campagnes dans l’ordre du fichier', () => {
    expect(syntheseDeCampagne(c, LIGNES, 't2')).toBeUndefined()
    expect(synthesesDeCampagnes(c, LIGNES).map((s) => s.periode)).toEqual(['annuelle', 't1', 's1'])
  })
  it('T1 clôturée (bilan 1 750) : base T2 1 550, retenu T2 1 950, écart +400', () => {
    const bilan = { parPortefeuille: { dig: { base: 1_000 * K, retenu: 1_050 * K }, dat: { base: 600 * K, retenu: 700 * K } } }
    const c2 = cadre([campagne('annuelle', []), campagne('t1', ['dig', 'dat'], 'cloturee'), campagne('t2', ['dig', 'dat']), campagne('s1', ['fin'])], { bilans: { t1: bilan } })
    const s = syntheseDeCampagne(c2, LIGNES, 't2')
    expect([kE(s?.base), kE(s?.retenu), kE(s?.ecart)]).toEqual([1550, 1950, 400])
    expect(kE(passeAvant(c2, LIGNES, 'dig', 't2'))).toBe(1050)
    // F15 Q3 (V15-2) : le bilan figé reste celui de T1 (une retenue tardive ne le réécrit pas), mais le passé de T2 lit le constaté, retenue tardive comprise.
    const tardive = [...LIGNES, ligne('INI-030', 'dig', [100, 0, 0, 0])]
    expect(kE(syntheseDeCampagne(c2, tardive, 't1')?.retenu)).toBe(1750)
    expect(kE(passeAvant(c2, tardive, 'dig', 't2'))).toBe(1150)
    const sansBilan = cadre(c2.exercice.campagnes)
    expect(kE(passeAvant(sansBilan, tardive, 'dig', 't2'))).toBe(1150)
  })
  it('S1 clôturée (bilan 800) : base S2 1 600', () => {
    const c2 = cadre([...DEPART.slice(0, 2), campagne('s1', ['fin'], 'cloturee'), campagne('s2', ['fin'])], { bilans: { s1: { parPortefeuille: { fin: { base: 1_200 * K, retenu: 800 * K } } } } })
    expect(kE(syntheseDeCampagne(c2, LIGNES, 's2')?.base)).toBe(1600)
  })
  it('début d’exercice en avril : mêmes rangs, trimestres civils décalés', () => {
    const s = syntheseDeCampagne(cadre(DEPART, {}, undefined, 4), LIGNES, 't1')
    expect(s?.trimestres).toEqual(['2027-T2'])
    expect(kE(s?.base)).toBe(1600)
  })
  it('portefeuille sans enveloppe : base nulle, écart sur les seuls portefeuilles qui ont une base (Q4)', () => {
    const c2 = cadre(DEPART, {}, [ptf('dig', 4000), ptf('fin', 2400), ptf('dat', null)])
    const s = syntheseDeCampagne(c2, LIGNES, 't1')
    expect(s?.portefeuilles.map((p) => [p.portefeuille, kE(p.base), kE(p.ecart)])).toEqual([['dig', 1000, 50], ['dat', null, null]])
    expect([kE(s?.base), kE(s?.retenu), kE(s?.ecart)]).toEqual([1000, 1750, 50])
    const aucune = cadre([campagne('t1', ['dat'])], {}, [ptf('dat', null)])
    expect(syntheseDeCampagne(aucune, LIGNES, 't1')).toMatchObject({ base: null, ecart: null })
  })
})

describe('atterrissage (RG-PER-09 à 11, Q1, Q4)', () => {
  it('exemple : Digital 4 066,67, Data 2 733,33 (T2 : engagé 900 > base 566,67), Finance 2 400 ; total 10 400, +400', () => {
    const a = atterrissageExercice(cadre(DEPART), LIGNES)
    expect(a.portefeuilles.map((p) => [p.portefeuille, kE(p.total), kE(p.ecart)])).toEqual([['dig', 4066.67, 66.67], ['fin', 2400, 0], ['dat', 2733.33, 333.33]])
    const data = a.portefeuilles[2]
    expect(kE(data?.baseReevaluee)).toBe(566.67)
    expect(data?.trimestres.map((t) => [t.traite, kE(t.atterri)])).toEqual([[true, 700], [false, 900], [false, 566.67], [false, 566.67]])
    expect([kE(a.engage), kE(a.reserveComptee), kE(a.total), kE(a.ecart), kE(a.projection)]).toEqual([2550, 1200, 10_400, 400, 7920])
    expect(a.sansEnveloppe).toBe(0)
  })
  it('portefeuille sans campagne : quatre trimestres non traités, base réévaluée = enveloppe ÷ 4', () => {
    const c = cadre([campagne('t1', ['dig'])])
    expect(estTraite(c, 'dat', 1)).toBe(false)
    expect(kE(baseReevaluee(c, LIGNES, 'dat'))).toBe(600)
    // 700, 900 (engagé > 600), 600, 600
    expect(kE(atterrissagePortefeuille(c, LIGNES, 'dat').total)).toBe(2800)
  })
  it('tous les trimestres traités : base réévaluée 0, atterrissage = consommation', () => {
    const c = cadre([campagne('s1', ['fin']), campagne('s2', ['fin'])])
    expect(baseReevaluee(c, LIGNES, 'fin')).toBe(0)
    expect(kE(atterrissagePortefeuille(c, LIGNES, 'fin').total)).toBe(1600)
  })
  it('enveloppe globale non saisie : total, écart et réserve nuls ; portefeuilles calculés (RG-PER-13)', () => {
    const a = atterrissageExercice(cadre(DEPART, { disponible: null, reserve: null }), LIGNES)
    expect([a.total, a.ecart, a.reserveComptee]).toEqual([null, null, null])
    expect(kE(a.portefeuilles[0]?.total)).toBe(4066.67)
    expect(kE(syntheseDeCampagne(cadre(DEPART, { disponible: null, reserve: null }), LIGNES, 'annuelle')?.annuelle?.resteAAffecter)).toBeNull()
  })
  it('sans enveloppe : base nulle, engagé pris d’abord sur la réserve, dépassement au-delà (Q4)', () => {
    const c = cadre(DEPART, { reserve: 1_200 * K }, [ptf('dig', 4000), ptf('fin', 2400), ptf('dat', null)])
    const a = atterrissageExercice(c, LIGNES)
    const data = a.portefeuilles[2]
    expect([data?.baseReevaluee, data?.ecart, kE(data?.total)]).toEqual([null, null, 1800])
    expect(data?.trimestres.every((t) => t.base === null)).toBe(true)
    expect([kE(a.sansEnveloppe), kE(a.reserveComptee), kE(a.total)]).toEqual([1800, 1800, 8266.67])
    // Sans portefeuille de l'exercice : un groupe à part, sans enveloppe.
    const orphelines = atterrissageExercice(cadre(DEPART), [...LIGNES, ligne('INI-040', null, [100, 100, 0, 0]), ligne('INI-041', 'inconnu', [0, 0, 50, 0])])
    expect(orphelines.portefeuilles.at(-1)).toMatchObject({ portefeuille: null, enveloppe: null, total: 250 * K })
    expect(kE(orphelines.reserveComptee)).toBe(1200)
  })
  it('reliquat et projetées hors de l’atterrissage', () => {
    const avec = [...LIGNES, ligne('INI-050', 'dig', [300, 0, 0, 0], { retenue: false, reliquat: true, reliquatTrimestre: [350 * K, 0, 0, 0] })]
    expect(atterrissageExercice(cadre(DEPART), avec).total).toBe(atterrissageExercice(cadre(DEPART), LIGNES).total)
  })
})

describe('run nouveau dans la consommation (Q7, V13-14 révisé)', () => {
  // INI-060 retenue sur Finance : build 50 + run nouveau 50 par trimestre, soit 400 sur l'exercice dont 200 de run.
  const avecRun = [...LIGNES, ligne('INI-060', 'fin', [100, 100, 100, 100], { runTrimestre: [50 * K, 50 * K, 50 * K, 50 * K], runExercice: 200 * K })]
  it('une retenue avec run nouveau fait monter retenu et atterrissage de son build + run de l’année', () => {
    const c = cadre(DEPART)
    const avant = syntheseDeCampagne(c, LIGNES, 'annuelle')
    const apres = syntheseDeCampagne(c, avecRun, 'annuelle')
    expect(kE((apres?.annuelle?.retenu ?? 0) - (avant?.annuelle?.retenu ?? 0))).toBe(400)
    expect(apres?.annuelle?.run).toEqual({ existant: 7_500 * K, nouveau: 200 * K, annee: 7_700 * K })
    expect(kE((syntheseDeCampagne(c, avecRun, 's1')?.retenu ?? 0) - (syntheseDeCampagne(c, LIGNES, 's1')?.retenu ?? 0))).toBe(200)
    const tout = cadre([campagne('s1', ['fin']), campagne('s2', ['fin'])])
    expect(kE(atterrissagePortefeuille(tout, avecRun, 'fin').total)).toBe(2000)
    expect(kE((atterrissageExercice(c, avecRun).projection) - atterrissageExercice(c, LIGNES).projection)).toBe(400)
  })
})

describe('passé et initiatives finales (corrections d’audit L8)', () => {
  it('passé trimestre par trimestre : une période jamais ouverte compte son consommé ; Digital sans T1, base T2 = (4 000 − 1 050) ÷ 3', () => {
    const c = cadre([campagne('t2', ['dig', 'dat'])])
    expect(kE(passeAvant(c, LIGNES, 'dig', 't2'))).toBe(1050)
    expect(kE(syntheseDeCampagne(c, LIGNES, 't2')?.portefeuilles[0]?.base)).toBe(983.33)
    // F15 Q3 (V15-2) : le bilan figé d'une campagne clôturée n'entre pas dans le passé, toujours lu sur la consommation constatée (S1 : 800, T3 : 400).
    const s2 = cadre([campagne('s1', ['fin'], 'cloturee'), campagne('t4', ['fin'])], { bilans: { s1: { parPortefeuille: { fin: { base: 1_200 * K, retenu: 700 * K } } } } })
    expect(kE(passeAvant(s2, LIGNES, 'fin', 't4'))).toBe(800 + 400)
  })
  it('INI-012 close après T2 garde ses 900 dans le consommé de Digital ; une close ne consomme plus à l’avenir', () => {
    const c = cadre([campagne('t1', ['dig', 'dat'], 'cloturee'), campagne('t2', ['dig', 'dat'])])
    const close = LIGNES.map((l) => (l.initiative === 'INI-012' ? { ...l, finale: true } : l))
    const dig = atterrissagePortefeuille(c, close, 'dig')
    expect(kE(dig.consomme)).toBe(1200 + 900)
    expect(kE(passeAvant(c, close, 'dig', 't3'))).toBe(2100)
    // INI-001 abandonnée : ses 600 de T3 et T4 sortent de l'avenir ; base réévaluée (4 000 − 2 100) ÷ 2 = 950 > 130.
    const abandon = close.map((l) => (l.initiative === 'INI-001' ? { ...l, finale: true } : l))
    const a = atterrissagePortefeuille(c, abandon, 'dig')
    expect(a.trimestres.map((t) => kE(t.consommation))).toEqual([1050, 1050, 130, 130])
    expect([kE(a.baseReevaluee), kE(a.total)]).toEqual([950, 4000])
    // Annuelle : une finale ne compte que ses trimestres traités.
    expect(kE(syntheseDeCampagne(cadre([campagne('annuelle', []), ...c.exercice.campagnes]), abandon, 'annuelle')?.annuelle?.retenu)).toBe(6960 - 1200)
  })
})

describe('repère trimestriel (Q3, V13-10)', () => {
  it('Σ des bases du trimestre + reliquats du trimestre ; nul sans aucune base', () => {
    const c = cadre(DEPART)
    // T1 : dig 1 000 + fin 1 200 ÷ 2 + dat 600 = 2 200 ; T3 : dig 983,33 + fin 800 + dat 566,67 = 2 350
    expect(kE(repereTrimestre(c, LIGNES, 1))).toBe(2200)
    expect(kE(repereTrimestre(c, LIGNES, 3))).toBe(2350)
    expect(kE(baseTrimestre(c, LIGNES, 'fin', 2))).toBe(600)
    const avec = [...LIGNES, ligne('INI-050', 'dig', [300, 0, 0, 0], { retenue: false, reliquat: true, reliquatTrimestre: [350 * K, 0, 0, 0] })]
    expect(kE(repereTrimestre(c, avec, 1))).toBe(2550)
    expect(repereTrimestre(cadre(DEPART, {}, [ptf('dig', null)]), LIGNES, 1)).toBeNull()
  })
})

describe('lignePeriode (V13-2 à V13-4)', () => {
  const m = (p: Partial<MontantsInitiative> = {}) => ({
    dansLaCampagne: true, statutBudget: 'engagee' as const, reliquatEngage: false, buildExercice: 400, runExercice: 40, totalExercice: 440, compositionExercice: { interne: 0, externe: 0, accompagnement: 0, capex: 300, opex: 100, chargeInterneEuros: 0 },
    trimestresExercice: [100, 100, 100, 100].map((b, k) => ({ trimestre: `2027-T${String(k + 1)}`, build: b, run: 10, total: b + 10 })) as MontantsInitiative['trimestresExercice'], ...p,
  })
  const i = (p: object = {}) => ({ id: 'INI-001' as IniId, portefeuille: 'dig', campagneRetenue: 'EXE-2027-T1' as never, statut: 'en_instruction' as const, ...p })
  const EXE = 'EXE-2027' as ExerciceId
  it('retenue, projetée, reliquat, finale, non retenue, autre exercice', () => {
    expect(lignePeriode(EXE, i(), m())).toMatchObject({ retenue: true, projetee: false, consommation: [110, 110, 110, 110], runTrimestre: [10, 10, 10, 10], montantExercice: 440, runExercice: 40, reliquatTrimestre: [0, 0, 0, 0] })
    expect(lignePeriode(EXE, i({ campagneRetenue: null }), m())).toMatchObject({ retenue: false, projetee: true })
    expect(lignePeriode(EXE, i({ campagneRetenue: 'EXE-2026-A' }), m())).toMatchObject({ retenue: false, projetee: true })
    expect(lignePeriode(EXE, i(), m({ reliquatEngage: true }))).toMatchObject({ retenue: false, projetee: false, reliquat: true, reliquatTrimestre: [110, 110, 110, 110] })
    expect(lignePeriode(EXE, i({ statut: 'cloturee' }), m())).toMatchObject({ retenue: true, finale: true, projetee: false })
    expect(lignePeriode(EXE, i({ statut: 'abandonnee', campagneRetenue: null }), m())).toMatchObject({ retenue: false, finale: true, projetee: false })
    expect(lignePeriode(EXE, i(), m({ statutBudget: 'non_retenue' }))).toMatchObject({ retenue: false, projetee: false })
    expect(lignePeriode(EXE, i(), m({ dansLaCampagne: false }))).toMatchObject({ retenue: false, projetee: false })
  })
})

describe('arrondi des ETP (RG-PER-12)', () => {
  it.each([[0, 0], [0.5, 0.5], [0.51, 1], [4.999_999, 5], [0.35, 0.5], [4.67, 5], [2, 2], [1.0000001, 1], [0.1 + 0.2, 0.5]])('%f → %f', (v, a) => {
    expect(arrondirEtp(v)).toBe(a)
  })
  it('total = somme des arrondis : 7,5 pour 7,02 calculés', () => {
    const r = etpArrondis([4.67, 0.35, 2])
    expect(r.total.arrondi).toBe(7.5)
    expect(r.total.calcule).toBeCloseTo(7.02, 9)
    expect(r.valeurs.map((x) => x.arrondi)).toEqual([5, 0.5, 2])
  })
})

describe('atterrissage borné au retenu (décision porteur 13 déc.)', () => {
  it('un portefeuille sans trimestre traité : l\'atterrissage ne descend jamais sous le retenu et peut dépasser l\'enveloppe', () => {
    const c = cadre([campagne('annuelle', [])], {}, [ptf('dig', 1000)])
    const l = [ligne('INI-001', 'dig', [600, 600, 600, 600])]
    const a = atterrissagePortefeuille(c, l, 'dig')
    expect(a.total).toBeGreaterThanOrEqual(2400 * K)
    expect(kE(a.ecart)).toBe(1400)
  })
})
