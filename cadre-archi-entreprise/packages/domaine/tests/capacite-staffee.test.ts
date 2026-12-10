import { describe, expect, it } from 'vitest'
import { capaciteMaximale, capaciteMoyenne, capacitesDesEquipes, capaciteStaffee, capaciteSurTrimestres, SANS_CAPACITE } from '../src/index.ts'

// LLD exercice-budgetaire § 2.2 : la capacité staffée d'un portefeuille se déduit des équipes actives au trimestre.
const EQUIPES = [
  { portefeuille: 'digital', personnes: 6, active: true },
  { portefeuille: 'digital', personnes: 2, active: true, debut: '2027-T3' },
  { portefeuille: 'digital', personnes: 3, active: true, fin: '2027-T1' },
  { portefeuille: 'digital', personnes: 9, active: false },
  { portefeuille: 'finance', personnes: 4, active: true, debut: '2028-T1' },
  { portefeuille: null, personnes: 5, active: true },
]
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']

describe('capacité staffée', () => {
  it('somme des personnes des équipes actives au trimestre, période incluse ; une équipe inactive ne compte jamais', () => {
    expect(T.map((q) => capaciteStaffee(EQUIPES, 'digital', q))).toEqual([9, 6, 8, 8])
  })
  it('nulle sans équipe déclarée, zéro avec des équipes hors de leur période', () => {
    expect(capaciteStaffee(EQUIPES, 'data', '2027-T1')).toBeNull()
    expect(capaciteStaffee(EQUIPES, 'finance', '2027-T1')).toBe(0)
    expect(capaciteStaffee(EQUIPES, 'finance', '2028-T1')).toBe(4)
  })
  it('le total ne compte que les portefeuilles du périmètre, et reste nul si aucun n’a d’équipe', () => {
    const c = capacitesDesEquipes(EQUIPES, ['digital', 'finance', 'data'])
    expect(capaciteSurTrimestres(c, null, T)).toEqual([9, 6, 8, 8])
    expect(capacitesDesEquipes(EQUIPES, ['data'])(null, '2027-T1')).toBeNull()
    expect(capacitesDesEquipes(EQUIPES, ['digital'])('finance', '2028-T1')).toBe(4)
  })
  it('moyenne au centième et maximum des capacités connues', () => {
    const c = capacitesDesEquipes(EQUIPES, ['digital', 'finance'])
    expect(capaciteMoyenne(c, 'digital', T)).toBe(7.75)
    expect(capaciteMoyenne(c, 'data', T)).toBeNull()
    expect(capaciteMoyenne(SANS_CAPACITE, null, T)).toBeNull()
    expect(capaciteMaximale([null, 3, 7, null])).toBe(7)
    expect(capaciteMaximale([null, null])).toBeNull()
  })
})
