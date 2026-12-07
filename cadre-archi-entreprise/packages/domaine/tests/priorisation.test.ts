import { describe, expect, it } from 'vitest'
import {
  alertesClassement, alertesRang, changementsClassement, classementEnVigueur, comparerPriorite, construireClassement, effetPriorise, etatPlafond, etatsPlafond, ordreMatrice, ordreWsjf, plafondP1De,
  scoreWsjf, verifierClassement, Wsjf, type InitiativeClassable,
} from '../src/index.ts'

const ini = (id: string, priorite: InitiativeClassable['priorite'], rang: number | null = null, extra: Partial<InitiativeClassable> = {}): InitiativeClassable => ({ id, portefeuille: 'digital', statut: 'en_instruction', priorite, rang, ...extra })
const PARAM = { plafondP1: 2, portefeuilles: [{ code: 'digital', plafondP1: null }, { code: 'finance', plafondP1: 1 }] }

describe('plafond de P1 (RG-PRI-02)', () => {
  it('le plafond du portefeuille prime, sinon le global', () => {
    expect(plafondP1De('finance', PARAM)).toBe(1)
    expect(plafondP1De('digital', PARAM)).toBe(2)
    expect(plafondP1De('inconnu', PARAM)).toBe(2)
  })
  it('dépasser est une alerte (excédent), pas un refus ; les initiatives closes ne comptent pas', () => {
    const l = [ini('INI-001', 'p1', 1), ini('INI-002', 'p1', 2), ini('INI-003', 'p1'), ini('INI-004', 'p1', null, { statut: 'cloturee' }), ini('INI-005', 'p2')]
    expect(etatPlafond(l, 'digital', PARAM)).toEqual({ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 })
    expect(etatPlafond(l.slice(0, 2), 'digital', PARAM).depasse).toBe(false)
  })
  it('liste les portefeuilles du paramétrage et ceux qui portent une P1, triés', () => {
    expect(etatsPlafond([ini('INI-001', 'p1', 1, { portefeuille: 'rh' })], PARAM).map((e) => e.portefeuille)).toEqual(['digital', 'finance', 'rh'])
  })
})

describe('classement en vigueur et ordre (RG-PRI-01)', () => {
  it('P1 classées par rang, P1 non classées, P2, P3, puis ID numérique', () => {
    const l = [ini('INI-010', 'p3'), ini('INI-002', 'p2'), ini('INI-009', 'p1'), ini('INI-003', 'p1', 2), ini('INI-004', 'p1', 1)]
    expect(l.toSorted(comparerPriorite).map((i) => i.id)).toEqual(['INI-004', 'INI-003', 'INI-009', 'INI-002', 'INI-010'])
    const v = classementEnVigueur(l, 'digital')
    expect(v.classees.map((i) => i.id)).toEqual(['INI-004', 'INI-003'])
    expect(v.nonClassees.map((i) => i.id)).toEqual(['INI-009'])
  })
  it('alerte un rang partagé et un rang sur une non-P1, sans rien refuser', () => {
    const a = alertesRang([ini('INI-001', 'p1', 1), ini('INI-002', 'p1', 1), ini('INI-003', 'p2', 4), ini('INI-004', 'p1', 1, { portefeuille: 'finance' })])
    expect(a.get('INI-001')).toEqual(['rang_en_double'])
    expect(a.get('INI-002')).toEqual(['rang_en_double'])
    expect(a.get('INI-003')).toEqual(['rang_hors_p1'])
    expect(a.has('INI-004')).toBe(false)
  })
  it('la matrice des adhérences groupe par portefeuille puis trie par priorité et rang', () => {
    const l = [{ ...ini('INI-001', 'p3'), portefeuille: 'a' }, { ...ini('INI-002', 'p1', 2), portefeuille: 'a' }, { ...ini('INI-003', 'p1', 1), portefeuille: 'a' }, { ...ini('INI-004', 'p2'), portefeuille: null }]
    expect(ordreMatrice(l).map((i) => i.id)).toEqual(['INI-003', 'INI-002', 'INI-001', 'INI-004'])
  })
})

describe('WSJF : calculé, jamais décisif', () => {
  it('coût du retard = somme des trois notes, score = coût / taille, deux décimales ; le levier n\'y entre pas', () => {
    expect(scoreWsjf({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 5, effetLevier: 5 })).toEqual({ coutDuRetard: 12, score: 2.4 })
    expect(scoreWsjf({ valeurMetier: 4, urgence: 3, reductionRisque: 2, taille: 3, effetLevier: null })).toEqual({ coutDuRetard: 9, score: 3 })
    expect(scoreWsjf({ valeurMetier: 4, urgence: 3, reductionRisque: 3, taille: 3, effetLevier: null })).toEqual({ coutDuRetard: 10, score: 3.33 })
  })
  it('sans toutes les notes de coût, ou sans taille : pas de score', () => {
    expect(scoreWsjf(null)).toEqual({ coutDuRetard: null, score: null })
    expect(scoreWsjf({ valeurMetier: 5, urgence: null, reductionRisque: 3, taille: 5, effetLevier: 4 })).toEqual({ coutDuRetard: null, score: null })
    expect(scoreWsjf({ valeurMetier: 5, urgence: 1, reductionRisque: 3, taille: null, effetLevier: null })).toEqual({ coutDuRetard: 9, score: null })
  })
  it('refuse une note hors échelle : 1 à 5 pour les axes, 1, 2, 3, 5, 8 pour la taille', () => {
    expect(Wsjf.safeParse({ valeurMetier: 8 }).success).toBe(false)
    expect(Wsjf.safeParse({ valeurMetier: 4, effetLevier: 5 }).success).toBe(true)
    expect(Wsjf.safeParse({ taille: 4 }).success).toBe(false)
    expect(Wsjf.safeParse({ taille: 8 }).success).toBe(true)
  })
  it('suggère un ordre : score décroissant, non notées en dernier', () => {
    expect(ordreWsjf([{ id: 'INI-003', score: null }, { id: 'INI-002', score: 1 }, { id: 'INI-001', score: 3 }]).map((l) => l.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
  })
})

describe('brouillon de priorisation (RG-PRI-03)', () => {
  const vigueur = [ini('INI-001', 'p1', 1), ini('INI-002', 'p1', 2), ini('INI-003', 'p1'), ini('INI-004', 'p2')]
  it('construit un classement : rangs 1..n pour les P1, déclassements sans rang', () => {
    expect(construireClassement(['INI-002', 'INI-001'], [{ id: 'INI-003', priorite: 'p2' }])).toEqual([
      { id: 'INI-002', priorite: 'p1', rang: 1 }, { id: 'INI-001', priorite: 'p1', rang: 2 }, { id: 'INI-003', priorite: 'p2', rang: null },
    ])
  })
  it('nomme les changements et ignore ce qui ne bouge pas', () => {
    const propose = construireClassement(['INI-002', 'INI-001', 'INI-003', 'INI-004'])
    expect(changementsClassement(propose, vigueur).map((c) => [c.id, c.nature])).toEqual([['INI-002', 'monte'], ['INI-001', 'descend'], ['INI-003', 'classee'], ['INI-004', 'promue']])
    expect(changementsClassement(construireClassement(['INI-001', 'INI-002']), vigueur)).toEqual([])
    expect(changementsClassement(construireClassement(['INI-001'], [{ id: 'INI-002', priorite: 'p3' }]), vigueur).map((c) => [c.id, c.nature])).toEqual([['INI-002', 'declassee']])
  })
  it('vérifie : inconnue, autre portefeuille, doublon, rang manquant ou hors P1, rang partagé', () => {
    const v = (p: Parameters<typeof verifierClassement>[0]) => verifierClassement(p, [...vigueur, ini('INI-009', 'p1', 5, { portefeuille: 'finance' })], 'digital')
    expect(v(construireClassement(['INI-001', 'INI-002']))).toBeNull()
    expect(v([])).toBe('classement_vide')
    expect(v(construireClassement(['INI-001', 'INI-001']))).toBe('initiative_en_double')
    expect(v(construireClassement(['INI-077']))).toBe('initiative_inconnue')
    expect(v(construireClassement(['INI-009']))).toBe('portefeuille_different')
    expect(v([{ id: 'INI-001', priorite: 'p1', rang: null }])).toBe('rang_manquant')
    expect(v([{ id: 'INI-001', priorite: 'p2', rang: 3 }])).toBe('rang_hors_p1')
    expect(v([{ id: 'INI-001', priorite: 'p1', rang: 1 }, { id: 'INI-002', priorite: 'p1', rang: 1 }])).toBe('rang_en_double')
  })
  it('alerte une initiative classée avant son prérequis et deux P1 en conflit côte à côte sur la même période', () => {
    const contexte = {
      prerequis: new Map([['INI-001', ['INI-003']]]),
      conflits: new Set(['INI-001|INI-002']),
      periodes: new Map([['INI-001', { debut: '2027-T1', fin: '2027-T2' }], ['INI-002', { debut: '2027-T2', fin: '2027-T3' }], ['INI-003', { debut: '2026-T4', fin: '2026-T4' }]] as const),
    } as const
    expect(alertesClassement(['INI-001', 'INI-002', 'INI-003'], contexte)).toEqual([
      { code: 'classee_avant_prerequis', id: 'INI-001', avec: 'INI-003' }, { code: 'conflit_cote_a_cote', id: 'INI-001', avec: 'INI-002' },
    ])
    expect(alertesClassement(['INI-003', 'INI-002', 'INI-001'], contexte)).toEqual([{ code: 'conflit_cote_a_cote', id: 'INI-002', avec: 'INI-001' }])
    // Périodes disjointes : pas d'alerte de conflit ; un prérequis hors classement n'alerte pas.
    expect(alertesClassement(['INI-001', 'INI-002'], { ...contexte, periodes: new Map([['INI-001', { debut: '2027-T1', fin: '2027-T1' }], ['INI-002', { debut: '2027-T3', fin: '2027-T3' }]] as const) })).toEqual([])
  })
  it('l\'effet d\'un lien accepté : rang seulement pour une P1', () => {
    expect(effetPriorise({ priorite: 'p1', rang: 3 })).toEqual({ priorite: 'p1', rang: 3 })
    expect(effetPriorise({ priorite: 'p2', rang: 3 })).toEqual({ priorite: 'p2', rang: null })
  })
})
