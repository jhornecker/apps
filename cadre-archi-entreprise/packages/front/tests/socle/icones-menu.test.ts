import { describe, expect, it } from 'vitest'
import { CLES_ICONES_MENU, masqueIconeMenu } from '../../app/utils/icones-menu'
import { RUBRIQUES } from '../../app/utils/menu'

describe('icônes du menu', () => {
  it('chaque rubrique visible a son pictogramme, distinct des autres', () => {
    const visibles = RUBRIQUES.filter((r) => r.horsMenu !== true).map((r) => r.cle)
    for (const cle of visibles) expect(CLES_ICONES_MENU, cle).toContain(cle)
    expect(new Set(visibles.map(masqueIconeMenu)).size).toBe(visibles.length)
  })
})
