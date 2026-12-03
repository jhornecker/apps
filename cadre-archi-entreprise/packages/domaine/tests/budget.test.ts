import { describe, expect, it } from 'vitest'
import {
  EnveloppeExercice,
  exerciceDeTrimestre,
  formaterMontant,
  ParametresBudget,
  PARAMETRES_BUDGET_PAR_DEFAUT,
  rangDansExercice,
  trimestresDeExercice,
} from '../src/index.ts'

describe('exercice fiscal', () => {
  it('suit l\'année civile par défaut', () => {
    expect(exerciceDeTrimestre('2027-T1')).toBe(2027)
    expect(exerciceDeTrimestre('2027-T4')).toBe(2027)
    expect(trimestresDeExercice(2027)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
  })
  it('décale les trimestres quand l\'exercice commence en avril', () => {
    expect(exerciceDeTrimestre('2027-T1', 4)).toBe(2026)
    expect(exerciceDeTrimestre('2027-T2', 4)).toBe(2027)
    expect(exerciceDeTrimestre('2028-T1', 4)).toBe(2027)
    expect(trimestresDeExercice(2027, 4)).toEqual(['2027-T2', '2027-T3', '2027-T4', '2028-T1'])
    expect(rangDansExercice('2027-T2', 4)).toBe(1)
    expect(rangDansExercice('2028-T1', 4)).toBe(4)
  })
  it('refuse ce qui n\'est pas un trimestre', () => {
    expect(exerciceDeTrimestre('2027')).toBeNull()
    expect(rangDansExercice('2027-05-01')).toBeNull()
  })
})

describe('paramétrage du budget', () => {
  it('a des défauts sans rien saisir', () => {
    expect(PARAMETRES_BUDGET_PAR_DEFAUT).toMatchObject({ debutExerciceMois: 1, coutJourSquad: 700, coefficientProjet: 1.8, seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3, enveloppesGlobales: [] })
  })
  it('refuse un exercice qui ne commence pas au début d\'un trimestre', () => {
    expect(ParametresBudget.safeParse({ debutExerciceMois: 2 }).success).toBe(false)
    expect(ParametresBudget.safeParse({ debutExerciceMois: 4 }).success).toBe(true)
  })
  it('refuse des seuils incohérents', () => {
    expect(ParametresBudget.safeParse({ seuilAllongerTrimestres: 3, seuilStafferTrimestres: 3 }).success).toBe(false)
  })
  it('refuse deux enveloppes pour le même exercice', () => {
    const doublon = [{ exercice: 2027, capex: 1 }, { exercice: 2027, opex: 2 }]
    expect(ParametresBudget.safeParse({ enveloppesGlobales: doublon }).success).toBe(false)
  })
  it('ne porte pas de revex sur une enveloppe de portefeuille', () => {
    expect(EnveloppeExercice.safeParse({ exercice: 2027, capex: 1_000_000, revex: 5 }).success).toBe(false)
  })
})

describe('formatage des montants', () => {
  it('met des k€ sous le million et des M€ à virgule au-delà', () => {
    expect(formaterMontant(420_000)).toBe('420 k€')
    expect(formaterMontant(1_250_000)).toBe('1,3 M€')
    expect(formaterMontant(2_790_000)).toBe('2,8 M€')
    expect(formaterMontant(999_600)).toBe('1,0 M€')
    expect(formaterMontant(0)).toBe('0 k€')
  })
  it('garde le code d\'une autre devise et le signe', () => {
    expect(formaterMontant(-132_000)).toBe('−132 k€')
    expect(formaterMontant(500_000, 'USD')).toBe('500 kUSD')
  })
})
