// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { surligner } from '~/utils/surligner'

describe('surligner', () => {
  it('surligne les mots donnés malgré accents, casse et pluriels', () => {
    expect(surligner('Prévoir les Ruptures de rayon', ['rupture'])).toEqual([
      { texte: 'Prévoir les ', surligne: false },
      { texte: 'Ruptures', surligne: true },
      { texte: ' de rayon', surligne: false },
    ])
  })
  it('ne surligne rien sans mot et garde les segments voisins de même nature ensemble', () => {
    expect(surligner('un texte', [])).toEqual([{ texte: 'un texte', surligne: false }])
    expect(surligner('prévisions, prévision', ['prévision']).map((s) => s.surligne)).toEqual([true, false, true])
  })
})
