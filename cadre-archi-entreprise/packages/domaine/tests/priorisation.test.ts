import { describe, expect, it } from 'vitest'
import {
  etatPlafond, etatsPlafond, ordreMatrice, plafondP1De, scoreWsjf, Wsjf, type InitiativeClassable,
} from '../src/index.ts'

const ini = (id: string, priorite: InitiativeClassable['priorite'], extra: Partial<InitiativeClassable> = {}): InitiativeClassable => ({ id, portefeuille: 'digital', statut: 'en_instruction', priorite, ...extra })
const PARAM = { plafondP1: 2, portefeuilles: [{ code: 'digital', plafondP1: null }, { code: 'finance', plafondP1: 1 }] }

describe('plafond de P1 (RG-PRI-02)', () => {
  it('le plafond du portefeuille prime, sinon le global', () => {
    expect(plafondP1De('finance', PARAM)).toBe(1)
    expect(plafondP1De('digital', PARAM)).toBe(2)
    expect(plafondP1De('inconnu', PARAM)).toBe(2)
  })
  it('dépasser est une alerte (excédent), pas un refus ; les initiatives closes ne comptent pas', () => {
    const l = [ini('INI-001', 'p1'), ini('INI-002', 'p1'), ini('INI-003', 'p1'), ini('INI-004', 'p1', { statut: 'cloturee' }), ini('INI-005', 'p2')]
    expect(etatPlafond(l, 'digital', PARAM)).toEqual({ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 })
    expect(etatPlafond(l.slice(0, 2), 'digital', PARAM).depasse).toBe(false)
  })
  it('liste les portefeuilles du paramétrage et ceux qui portent une P1, triés', () => {
    expect(etatsPlafond([ini('INI-001', 'p1', { portefeuille: 'rh' })], PARAM).map((e) => e.portefeuille)).toEqual(['digital', 'finance', 'rh'])
  })
})

describe('ordre de la matrice des adhérences', () => {
  it('groupe par portefeuille puis trie par priorité, puis par ID', () => {
    const l = [{ ...ini('INI-001', 'p3'), portefeuille: 'a' }, { ...ini('INI-002', 'p1'), portefeuille: 'a' }, { ...ini('INI-003', 'p2'), portefeuille: 'a' }, { ...ini('INI-004', 'p2'), portefeuille: null }]
    expect(ordreMatrice(l).map((i) => i.id)).toEqual(['INI-002', 'INI-003', 'INI-001', 'INI-004'])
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
})
