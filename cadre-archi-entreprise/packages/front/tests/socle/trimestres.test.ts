import { describe, expect, it } from 'vitest'
import {
  decaler, estTrimestre, fenetreDepuisAnnee, indexTrimestre, lireTrimestre, partiesTrimestre, trimestreCourant, trimestreDeDate, trimestreDepuisIndex, trimestresDesAnnees, trimestresProposes,
} from '~/utils/trimestres'

describe('trimestres (un seul module pour lire, numéroter, décaler et lister)', () => {
  it('reconnaît et lit un trimestre', () => {
    expect(estTrimestre('2027-T3')).toBe(true)
    expect(['2027-T5', '2027', '27-T1', null, undefined, 3].map(estTrimestre)).toEqual([false, false, false, false, false, false])
    expect(lireTrimestre('2027-T3')).toEqual({ annee: 2027, rang: 3 })
    expect(lireTrimestre('2027')).toBeUndefined()
    expect(partiesTrimestre('2027-T3')).toEqual({ annee: '2027', trimestre: '3', an: '27' })
  })
  it('numérote et décale, d\'une année sur l\'autre', () => {
    expect(trimestreDepuisIndex(indexTrimestre('2027-T3'))).toBe('2027-T3')
    expect(indexTrimestre('2027-T1') - indexTrimestre('2026-T4')).toBe(1)
    expect(decaler('2026-T4', 1)).toBe('2027-T1')
    expect(decaler('2027-T1', -5)).toBe('2025-T4')
  })
  it('liste les trimestres d\'années, d\'une fenêtre ou d\'un horizon', () => {
    expect(trimestresDesAnnees([2027])).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
    expect(fenetreDepuisAnnee(2028)).toHaveLength(8)
    expect(fenetreDepuisAnnee(2028)[0]).toBe('2028-T1')
    expect(fenetreDepuisAnnee(2028, 3)).toEqual(['2028-T1', '2028-T2', '2028-T3'])
    expect(trimestresProposes({ annee: 2026, trimestre: 4 }, 2, ['2030-T1', '2027-T1'])).toEqual(['2026-T4', '2027-T1', '2030-T1'])
  })
  it('le trimestre d\'une date ISO se lit sur la chaîne ; une date illisible donne null', () => {
    expect(trimestreDeDate('2026-12-01')).toBe('2026-T4')
    expect(trimestreDeDate('2027-03-31')).toBe('2027-T1')
    expect(trimestreDeDate('2027-13-01')).toBeNull()
  })
  it('le trimestre courant se calcule en UTC : minuit UTC le 1er avril est déjà le deuxième trimestre, quel que soit le fuseau', () => {
    expect(trimestreCourant(new Date('2027-03-31T23:59:59Z'))).toEqual({ annee: 2027, trimestre: 1 })
    expect(trimestreCourant(new Date('2027-04-01T00:00:00Z'))).toEqual({ annee: 2027, trimestre: 2 })
    expect(trimestreCourant(new Date('2026-12-31T23:30:00Z'))).toEqual({ annee: 2026, trimestre: 4 })
    expect(trimestreCourant(new Date('2027-01-01T00:00:00Z'))).toEqual({ annee: 2027, trimestre: 1 })
  })
})
