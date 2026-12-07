import { describe, expect, it } from 'vitest'
import {
  barreInitiative, CampagneId, ExerciceId, IniId, initiativesADater, lotsDeLaRoadmap, lotsParEquipe, noeudDeSource, noeudsMetro, rangerParPortefeuille, rangerParPriorite, rangsDansLeTrimestre, situationDansExercice,
  type IniRoadmap, type LotLu,
} from '../src/index.ts'

// UX-E12-F03 : lecture de la Roadmap (fonctions pures).

type LotTest = IniRoadmap['lots'][number]
const lot = (n: number, surcharge: Partial<LotTest> = {}): LotTest => ({ id: `INI-004-L${String(n)}` as LotTest['id'], titre: `Lot ${String(n)}`, statut: 'a_planifier', dureeTrimestres: null, demarrage: null, equipe: null, ...surcharge })
const ini = (surcharge: Partial<IniRoadmap> = {}): IniRoadmap => ({
  id: IniId.parse('INI-004'), statut: 'en_instruction', titre: 'Initiative', portefeuille: 'digital', priorite: 'p1', dateSouhaitee: null, demarrage: null, dureeTrimestres: null, lots: [], ...surcharge,
})

describe('barreInitiative (RG-RMP-03)', () => {
  it('démarrage et durée de l\'initiative ; les lots n\'ont aucun effet sur la barre', () => {
    const i = ini({ demarrage: '2027-T3', dureeTrimestres: 4, lots: [lot(1, { demarrage: '2027-T2' })] })
    expect(barreInitiative(i)).toEqual({ debut: '2027-T3', duree: 4, fin: '2028-T2' })
  })
  it('durée nulle : un trimestre ; sans démarrage : aucune barre', () => {
    expect(barreInitiative(ini({ demarrage: '2027-T4' }))).toEqual({ debut: '2027-T4', duree: 1, fin: '2027-T4' })
    expect(barreInitiative(ini({ lots: [lot(1, { demarrage: '2027-T2' })] }))).toBeNull()
  })
})

describe('lotsDeLaRoadmap (RG-RMP-04)', () => {
  it('lot daté, lot à la suite avec son précédent, premier lot à la suite : suiteDe nul', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1, { dureeTrimestres: 2 }), lot(2), lot(3, { demarrage: '2028-T1', equipe: 'Socle' })] })
    const lus = lotsDeLaRoadmap(i)
    expect(lus.map((l) => [l.lot, l.debut, l.duree, l.fin, l.aLaSuite, l.suiteDe])).toEqual([
      ['INI-004-L1', '2027-T1', 2, '2027-T2', true, null], ['INI-004-L2', '2027-T3', 1, '2027-T3', true, 'INI-004-L1'], ['INI-004-L3', '2028-T1', 1, '2028-T1', false, null],
    ])
    expect(lus[2]?.equipe).toBe('Socle')
  })
  it('lot avant le démarrage : alerte ; lot abandonné et lot « à dater » exclus', () => {
    const i = ini({ demarrage: '2027-T3', lots: [lot(1, { demarrage: '2027-T2' }), lot(2, { statut: 'abandonne' }), lot(3)] })
    const lus = lotsDeLaRoadmap(i)
    expect(lus.map((l) => [l.lot, l.avantDemarrage])).toEqual([['INI-004-L1', true], ['INI-004-L3', false]])
    expect(lotsDeLaRoadmap(ini({ lots: [lot(1)] }))).toEqual([])
    expect(lotsDeLaRoadmap(ini({ demarrage: '2027-T1' }))).toEqual([])
  })
})

describe('initiativesADater (RG-RMP-09)', () => {
  it('sans démarrage, même avec un lot daté ; abandonnée exclue ; triées par ID', () => {
    const a = ini({ id: IniId.parse('INI-010'), lots: [lot(1, { demarrage: '2027-T1' })] })
    const b = ini({ id: IniId.parse('INI-009') })
    const c = ini({ id: IniId.parse('INI-011'), statut: 'abandonnee' })
    const d = ini({ id: IniId.parse('INI-012'), demarrage: '2027-T1' })
    expect(initiativesADater([a, b, c, d]).map((i) => i.id)).toEqual(['INI-009', 'INI-010'])
  })
})

const l = (initiative: string, debut: string, extra: Record<string, unknown> = {}) => ({ initiative, debut, ...extra })

describe('rangement (RG-RMP-07, RG-RMP-08)', () => {
  it('par priorité : P1 à P3, bandes vides omises, puis démarrage, puis ID', () => {
    const lignes = [l('INI-003', '2027-T2', { priorite: 'p3' }), l('INI-002', '2027-T3', { priorite: 'p1' }), l('INI-001', '2027-T3', { priorite: 'p1' }), l('INI-004', '2027-T1', { priorite: 'p1' })]
    expect(rangerParPriorite(lignes as never).map((b) => [b.code, b.lignes.map((x) => (x as { initiative: string }).initiative)])).toEqual([['p1', ['INI-004', 'INI-001', 'INI-002']], ['p3', ['INI-003']]])
  })
  it('par portefeuille : ordre donné, inconnus triés, sans portefeuille en dernier', () => {
    const lignes = [l('INI-001', '2027-T1', { portefeuille: null }), l('INI-002', '2027-T1', { portefeuille: 'zeta' }), l('INI-003', '2027-T1', { portefeuille: 'finance' }), l('INI-004', '2027-T1', { portefeuille: 'alpha' }), l('INI-005', '2027-T1', { portefeuille: 'digital' })]
    expect(rangerParPortefeuille(lignes as never, ['digital', 'finance', 'data']).map((b) => b.code)).toEqual(['digital', 'finance', 'alpha', 'zeta', null])
  })
})

describe('lotsParEquipe (RG-RMP-06)', () => {
  const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']
  const lu = (equipe: string | null, debut: string, duree: number): Pick<LotLu, 'equipe' | 'debut' | 'duree'> => ({ equipe, debut, duree })
  it('compte les lots dont la période couvre chaque trimestre ; deux graphies fusionnées ; sans équipe en dernier', () => {
    const r = lotsParEquipe([lu('Socle', '2027-T1', 2), lu('socle', '2027-T2', 1), lu('Données', '2027-T3', 1), lu(null, '2027-T1', 1)], T)
    expect(r).toEqual([{ equipe: 'Données', trimestres: [0, 0, 1, 0] }, { equipe: 'Socle', trimestres: [1, 2, 0, 0] }, { equipe: null, trimestres: [1, 0, 0, 0] }])
  })
  it('un lot hors fenêtre n\'est pas compté, son équipe n\'a pas de ligne', () => {
    expect(lotsParEquipe([lu('Socle', '2030-T1', 2)], T)).toEqual([])
  })
})

describe('situationDansExercice (RG-RMP-07)', () => {
  const exercice = ExerciceId.parse('EXE-2027')
  const retenue = (c: string | null) => ({ campagneRetenue: c === null ? null : CampagneId.parse(c) })
  it('retenue sur l\'exercice, retenue d\'un autre exercice ≠ retenue, projetée, non retenue', () => {
    expect(situationDansExercice(retenue('EXE-2027-T1'), { dansLaCampagne: true, statutBudget: 'retenu' as never }, exercice)).toBe('retenue')
    expect(situationDansExercice(retenue('EXE-2026-T1'), { dansLaCampagne: true, statutBudget: 'retenu' as never }, exercice)).toBe('projetee')
    expect(situationDansExercice(retenue(null), { dansLaCampagne: true, statutBudget: 'retenu' as never }, exercice)).toBe('projetee')
    expect(situationDansExercice(retenue(null), { dansLaCampagne: false, statutBudget: 'retenu' as never }, exercice)).toBe('non_retenue')
    expect(situationDansExercice(retenue(null), { dansLaCampagne: true, statutBudget: 'non_retenue' }, exercice)).toBe('non_retenue')
  })
})

describe('métro par lot (RG-RMP-05)', () => {
  it('points : les lots placés (abandonnés et « à dater » exclus) ; sans lot, l\'initiative datée ; rien sans date', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1, { dureeTrimestres: 2 }), lot(2, { statut: 'abandonne' }), lot(3, { demarrage: '2028-T1' })] })
    expect(noeudsMetro(i).map((n) => [n.noeud, n.lot, n.debut, n.fin])).toEqual([['INI-004-L1', 'INI-004-L1', '2027-T1', '2027-T2'], ['INI-004-L3', 'INI-004-L3', '2028-T1', '2028-T1']])
    expect(noeudsMetro(ini({ demarrage: '2027-T3', dureeTrimestres: 3 })).map((n) => [n.noeud, n.lot, n.debut, n.fin])).toEqual([['INI-004', null, '2027-T3', '2028-T1']])
    expect(noeudsMetro(ini())).toEqual([])
    expect(noeudsMetro(ini({ lots: [lot(1)] }))).toEqual([])
  })

  it('source : un lot ou l\'initiative sans lot portent la leur ; une dépendance de l\'initiative va à son premier lot placé ; sans point : nul', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1), lot(2)] })
    const n = noeudsMetro(i)
    expect(noeudDeSource(n, 'INI-004-L2', 'lot')).toBe('INI-004-L2')
    expect(noeudDeSource(n, 'INI-004', 'initiative')).toBe('INI-004-L1')
    expect(noeudDeSource(n, 'INI-004-L9', 'lot')).toBeNull()
    expect(noeudDeSource(noeudsMetro(ini({ demarrage: '2027-T1' })), 'INI-004', 'implicite')).toBe('INI-004')
    expect(noeudDeSource([], 'INI-004', 'initiative')).toBeNull()
  })

  it('rang : ordre d\'arrivée parmi les points du même portefeuille au même trimestre', () => {
    const r = rangsDansLeTrimestre([
      { noeud: 'a', portefeuille: 'x', debut: '2027-T1' }, { noeud: 'b', portefeuille: 'x', debut: '2027-T1' }, { noeud: 'c', portefeuille: 'y', debut: '2027-T1' },
      { noeud: 'd', portefeuille: 'x', debut: '2027-T2' }, { noeud: 'e', portefeuille: 'x', debut: '2027-T1' },
    ])
    expect([...r]).toEqual([['a', 0], ['b', 1], ['c', 0], ['d', 0], ['e', 2]])
  })
})
