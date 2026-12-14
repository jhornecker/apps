import { describe, expect, it } from 'vitest'
import { ecartMontantBudget } from '../src/index.ts'

describe('ecartMontantBudget : la règle unique du dépassement', () => {
  it('dépasse strictement au-delà de la référence', () => {
    expect(ecartMontantBudget(1_202_000, 884_000)).toEqual({ etat: 'depasse', depassement: 318_000, reste: 0 })
  })
  it('est dedans à l\'égalité et en deçà, avec le reste', () => {
    expect(ecartMontantBudget(884_000, 884_000)).toEqual({ etat: 'dedans', depassement: 0, reste: 0 })
    expect(ecartMontantBudget(800_000, 884_000)).toEqual({ etat: 'dedans', depassement: 0, reste: 84_000 })
  })
  it('ne compare rien sans référence', () => {
    expect(ecartMontantBudget(500_000, null)).toEqual({ etat: 'sans_reference', depassement: 0, reste: null })
  })
})
