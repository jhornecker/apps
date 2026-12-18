import { describe, expect, it } from 'vitest'
import {
  alertesLot, calendrierApresChangementDeLots, decalerDemarrage, DUREE_PAR_DEFAUT, periodeEstimee, EquipeLot, IniId, LotInitiative, lotsAvantDemarrage, placementsDeInitiative, precedentsDesLots, placementsDeToutes, sansDatesVides,
  type InitiativeDatee,
} from '../src/index.ts'

// UX-E12-F01, F02 : dates de l'initiative et de ses lots (fonctions pures).

const lot = (n: number, surcharge: Record<string, unknown> = {}): LotInitiative => LotInitiative.parse({ id: `INI-009-L${n}`, titre: `Lot ${n}`, statut: 'a_planifier', ...surcharge })
const ini = (surcharge: Partial<InitiativeDatee> = {}): InitiativeDatee => ({ id: IniId.parse('INI-009'), statut: 'en_instruction', demarrage: null, dureeTrimestres: null, lots: [], ...surcharge })
const debuts = (i: InitiativeDatee): Record<string, string> => Object.fromEntries(Object.entries(placementsDeInitiative(i)).map(([k, p]) => [k, `${p.debut}/${String(p.duree)}`]))

describe('placementsDeInitiative (RG-LOT-02)', () => {
  it('lot implicite : placé au démarrage pour la taille de l\'initiative, rien sans démarrage', () => {
    expect(debuts(ini({ demarrage: '2027-T2', dureeTrimestres: 3 }))).toEqual({ 'INI-009': '2027-T2/3' })
    expect(debuts(ini({ demarrage: '2027-T2' }))).toEqual({ 'INI-009': '2027-T2/1' })
    expect(debuts(ini())).toEqual({})
  })
  it('premier lot sans date = démarrage de l\'initiative ; les suivants s\'enchaînent selon les durées', () => {
    const i = ini({ demarrage: '2027-T4', lots: [lot(1, { dureeTrimestres: 2 }), lot(2), lot(3, { dureeTrimestres: 2 })] })
    expect(debuts(i)).toEqual({ 'INI-009-L1': '2027-T4/2', 'INI-009-L2': '2028-T2/1', 'INI-009-L3': '2028-T3/2' })
  })
  it('un lot daté est placé à son trimestre et ancre ceux qui le suivent', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1), lot(2, { demarrage: '2027-T4', dureeTrimestres: 2 }), lot(3)] })
    expect(debuts(i)).toEqual({ 'INI-009-L1': '2027-T1/1', 'INI-009-L2': '2027-T4/2', 'INI-009-L3': '2028-T2/1' })
  })
  it('initiative sans démarrage : lots « à dater », sauf ceux qu\'ancre un lot daté', () => {
    expect(debuts(ini({ lots: [lot(1), lot(2)] }))).toEqual({})
    expect(debuts(ini({ lots: [lot(1), lot(2, { demarrage: '2027-T3' }), lot(3)] }))).toEqual({ 'INI-009-L2': '2027-T3/1', 'INI-009-L3': '2027-T4/1' })
  })
  it('un lot abandonné est ignoré : ni placement, ni avance du curseur', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1, { statut: 'abandonne', dureeTrimestres: 4 }), lot(2)] })
    expect(debuts(i)).toEqual({ 'INI-009-L2': '2027-T1/1' })
  })
  it('un lot daté avant le précédent n\'est ni refusé ni réordonné : la suite repart de sa fin', () => {
    const i = ini({ demarrage: '2027-T3', lots: [lot(1, { dureeTrimestres: 2 }), lot(2, { demarrage: '2027-T1' }), lot(3)] })
    expect(debuts(i)).toEqual({ 'INI-009-L1': '2027-T3/2', 'INI-009-L2': '2027-T1/1', 'INI-009-L3': '2027-T2/1' })
  })
})

describe('lotsAvantDemarrage et alerte (RG-LOT-03)', () => {
  it('lot au T1, initiative au T2 : alerte ; jamais sans démarrage ni pour un lot à la suite', () => {
    const i = ini({ demarrage: '2027-T2', lots: [lot(1, { demarrage: '2027-T1' }), lot(2)] })
    expect([...lotsAvantDemarrage(i)]).toEqual(['INI-009-L1'])
    expect(lotsAvantDemarrage({ ...i, demarrage: null }).size).toBe(0)
    expect(alertesLot({ statut: 'a_planifier' }, { horsPerimetre: null, avantDemarrage: true })).toEqual(['lot_avant_demarrage'])
    expect(alertesLot({ statut: 'a_planifier' }, { horsPerimetre: null })).toEqual([])
  })
  it('un lot abandonné ne lève pas l\'alerte', () => {
    expect(lotsAvantDemarrage(ini({ demarrage: '2027-T2', lots: [lot(1, { demarrage: '2027-T1', statut: 'abandonne' })] })).size).toBe(0)
  })
})

describe('decalerDemarrage (RG-DEM-04, RG-LOT-04)', () => {
  const base = ini({ demarrage: '2027-T2', lots: [lot(1, { demarrage: '2027-T2' }), lot(2, { demarrage: '2027-T4' }), lot(3), lot(4, { demarrage: '2027-T3', statut: 'livre' })] })
  const demarrages = (i: InitiativeDatee): (string | null)[] => i.lots.map((l) => l.demarrage ?? null)
  it('+1 et +2 décalent les lots datés ; un lot livré ne bouge pas, un lot « à la suite » reste non daté', () => {
    expect(demarrages(decalerDemarrage(base, '2027-T3'))).toEqual(['2027-T3', '2028-T1', null, '2027-T3'])
    expect(demarrages(decalerDemarrage(base, '2027-T4'))).toEqual(['2027-T4', '2028-T2', null, '2027-T3'])
    expect(decalerDemarrage(base, '2027-T3').demarrage).toBe('2027-T3')
  })
  it('avancer décale vers le passé', () => {
    expect(demarrages(decalerDemarrage(base, '2027-T1'))).toEqual(['2027-T1', '2027-T3', null, '2027-T3'])
  })
  it('première date et retour à « à dater » ne bougent aucun lot', () => {
    const sans = { ...base, demarrage: null }
    expect(demarrages(decalerDemarrage(sans, '2028-T1'))).toEqual(demarrages(base))
    expect(demarrages(decalerDemarrage(base, null))).toEqual(demarrages(base))
    expect(decalerDemarrage(base, null).demarrage).toBeNull()
  })
  it('idempotent : même date, même objet', () => {
    expect(decalerDemarrage(base, '2027-T2')).toBe(base)
  })
})

describe('schémas et omission des clés nulles', () => {
  it('équipe : blanche refusée, 61 caractères refusés, 60 acceptés', () => {
    expect(EquipeLot.safeParse('  ').success).toBe(false)
    expect(EquipeLot.safeParse('é'.repeat(61)).success).toBe(false)
    expect(EquipeLot.safeParse('é'.repeat(60)).success).toBe(true)
  })
  it('lot : démarrage au format trimestre', () => {
    expect(LotInitiative.safeParse({ id: 'INI-009-L1', titre: 'a', statut: 'a_planifier', demarrage: '2027-T5' }).success).toBe(false)
  })
  it('sansDatesVides retire les clés nulles de l\'initiative et de ses lots, garde les renseignées', () => {
    const r = sansDatesVides({ type: 'initiative', demarrage: null, lots: [{ id: 'a', demarrage: null, equipe: null }, { id: 'b', demarrage: '2027-T1', equipe: 'X' }] })
    expect(r).toEqual({ type: 'initiative', lots: [{ id: 'a' }, { id: 'b', demarrage: '2027-T1', equipe: 'X' }] })
    expect(sansDatesVides({ type: 'initiative', demarrage: '2027-T1', lots: [] })).toEqual({ type: 'initiative', demarrage: '2027-T1', lots: [] })
    expect(sansDatesVides({ type: 'application', demarrage: null })).toEqual({ type: 'application', demarrage: null })
  })
})

describe('placementsDeToutes (UX-E12-L3)', () => {
  it('réunit les placements de toutes les initiatives, avec ou sans portefeuille ; une initiative à dater est absente', () => {
    const b = { ...ini({ demarrage: '2027-T1', dureeTrimestres: 2 }), id: IniId.parse('INI-002'), portefeuille: 'digital' }
    const a = { ...ini({ demarrage: '2027-T3', lots: [lot(1)] }), portefeuille: null }
    const c = { ...ini({ demarrage: null }), id: IniId.parse('INI-003'), portefeuille: 'autre' }
    expect(placementsDeToutes([a, b, c])).toEqual({ 'INI-002': { debut: '2027-T1', duree: 2 }, 'INI-009-L1': { debut: '2027-T3', duree: 1 } })
  })
  it('égale la réunion des placementsDeInitiative, rien pour une liste vide', () => {
    const a = ini({ demarrage: '2027-T2', lots: [lot(1), lot(2)] })
    expect(placementsDeToutes([a])).toEqual(placementsDeInitiative(a))
    expect(placementsDeToutes([])).toEqual({})
  })
})

describe('precedentsDesLots (RG-OLO-03)', () => {
  it('trois lots dont le deuxième est daté : le premier suit le démarrage, le troisième suit le deuxième', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1), lot(2, { demarrage: '2027-T4' }), lot(3)] })
    expect(precedentsDesLots(i)).toEqual({ 'INI-009-L1': null, 'INI-009-L3': 'INI-009-L2' })
  })
  it('un lot abandonné est sauté', () => {
    const i = ini({ demarrage: '2027-T1', lots: [lot(1), lot(2, { statut: 'abandonne' }), lot(3)] })
    expect(precedentsDesLots(i)).toEqual({ 'INI-009-L1': null, 'INI-009-L3': 'INI-009-L1' })
  })
  it('initiative à dater : un lot « à la suite » non placé n\'a pas d\'entrée ; un lot daté ancre le suivant', () => {
    expect(precedentsDesLots(ini({ lots: [lot(1), lot(2)] }))).toEqual({})
    expect(precedentsDesLots(ini({ lots: [lot(1), lot(2, { demarrage: '2027-T3' }), lot(3)] }))).toEqual({ 'INI-009-L3': 'INI-009-L2' })
  })
  it('initiative sans lot : aucune entrée', () => {
    expect(precedentsDesLots(ini({ demarrage: '2027-T1' }))).toEqual({})
  })
})

describe('periodeEstimee : projet non daté (déplacée de scenarios.ts, UX-E12-L3)', () => {
  const b = { dateSouhaitee: '2027-T1', dureeTrimestres: 2, lots: [lot(1, { dureeTrimestres: 1 }), lot(2)] }
  it('un lot, l\'initiative entière, ou un seul bloc sans lot', () => {
    expect(DUREE_PAR_DEFAUT).toBe(1)
    expect(periodeEstimee(b, 'INI-009-L2', '2026-12-01')).toEqual({ debut: '2027-T2', fin: '2027-T2' })
    expect(periodeEstimee(b, 'INI-009', '2026-12-01')).toEqual({ debut: '2027-T1', fin: '2027-T2' })
    expect(periodeEstimee({ dateSouhaitee: null, dureeTrimestres: 3, lots: [] }, 'INI-009', '2026-12-01')).toEqual({ debut: '2026-T4', fin: '2027-T2' })
  })
  it('un format de date souhaitée inconnu retombe sur le trimestre du jour', () => {
    expect(periodeEstimee({ dateSouhaitee: 'bientôt', dureeTrimestres: null, lots: [] }, 'INI-009', '2026-12-01')).toEqual({ debut: '2026-T4', fin: '2026-T4' })
  })
})

describe('calendrier après un lot antérieur au chantier (décision du 18 décembre)', () => {
  it('avance le démarrage au premier lot et la fin suit l\'étendue des lots', () => {
    // Chantier T3 2027, un lot daté T4 2026 (1 trim.), puis deux lots à la suite.
    const i = ini({ demarrage: '2027-T3' as never, dureeTrimestres: 10, lots: [lot(1, { demarrage: '2026-T4', dureeTrimestres: 1 }), lot(2, { dureeTrimestres: 4 }), lot(3, { dureeTrimestres: 4 })] })
    expect(calendrierApresChangementDeLots(i)).toEqual({ demarrage: '2026-T4', dureeTrimestres: 9 })
  })
  it('ne bouge rien sans lot antérieur, sans lots placés ou sans démarrage', () => {
    expect(calendrierApresChangementDeLots(ini({ demarrage: '2027-T3' as never, lots: [lot(1, { dureeTrimestres: 2 })] }))).toBeNull()
    expect(calendrierApresChangementDeLots(ini({ demarrage: null, lots: [lot(1, { demarrage: '2026-T4' })] }))).toBeNull()
    expect(calendrierApresChangementDeLots(ini({ demarrage: '2027-T3' as never, lots: [] }))).toBeNull()
  })
})
