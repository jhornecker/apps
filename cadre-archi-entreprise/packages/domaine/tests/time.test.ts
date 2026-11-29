import { describe, expect, it } from 'vitest'
import { estBonneNote, quadrantTime, SEUIL_BONNE_NOTE } from '../src/index.ts'

describe('quadrantTime', () => {
  it('place chaque couple de notes dans son quadrant (maquette 10)', () => {
    expect(quadrantTime(4, 2)).toBe('migrate')
    expect(quadrantTime(4, 4)).toBe('invest')
    expect(quadrantTime(2, 2)).toBe('eliminate')
    expect(quadrantTime(2, 4)).toBe('tolerate')
  })
  it('traite la note égale au seuil comme bonne et celle qui le précède comme faible', () => {
    expect(SEUIL_BONNE_NOTE).toBe(3)
    expect(estBonneNote(3)).toBe(true)
    expect(estBonneNote(2)).toBe(false)
    expect(quadrantTime(3, 3)).toBe('invest')
    expect(quadrantTime(2, 2)).toBe('eliminate')
  })
})
