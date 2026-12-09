import { describe, expect, it } from 'vitest'
import { effectifsQuadrants, medianeBasse, quadrantCoutValeur, SEUIL_VALEUR } from '../src/index.ts'

// UX-E08-F04 : critères Étant donné / Quand / Alors de la feature (données fictives, k€).
describe('vue Coût × valeur', () => {
  it('médiane basse : impair, pair, un point, aucun', () => {
    expect(medianeBasse([3_100, 210, 1_400, 520, 400])).toBe(520)
    expect(medianeBasse([900, 400, 2_200, 600])).toBe(600)
    expect(medianeBasse([700])).toBe(700)
    expect(medianeBasse([])).toBeNull()
  })

  it('quadrants aux bornes : valeur 3 et coût égal à la médiane, Quick wins ; 2,8 et 3 100, À questionner', () => {
    expect(SEUIL_VALEUR).toBe(3)
    expect(quadrantCoutValeur(3, 520, 520)).toBe('quick_wins')
    expect(quadrantCoutValeur(3, 521, 520)).toBe('projets_majeurs')
    expect(quadrantCoutValeur(2.9, 520, 520)).toBe('petits_gains')
    expect(quadrantCoutValeur(2.8, 3_100, 520)).toBe('a_questionner')
  })

  it('effectifs : chaque quadrant, zéro compris', () => {
    expect(effectifsQuadrants(['quick_wins', 'quick_wins', 'a_questionner'])).toEqual({ quick_wins: 2, projets_majeurs: 0, petits_gains: 0, a_questionner: 1 })
  })
})
