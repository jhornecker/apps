import { describe, expect, it } from 'vitest'
import { placerEtiquettes } from '../../app/utils/roadmap'

describe('étiquettes du plan de métro', () => {
  it('deux points voisins ne superposent pas leurs étiquettes : le second change d’emplacement', () => {
    const d = placerEtiquettes([{ x: 150, y: 80, longueur: 26 }, { x: 160, y: 80, longueur: 26 }])
    expect(d[0]).not.toBe(d[1])
  })
  it('des points éloignés gardent l’emplacement par défaut', () => {
    expect(placerEtiquettes([{ x: 150, y: 80, longueur: 10 }, { x: 600, y: 80, longueur: 10 }])).toEqual([-8, -8])
  })
  it('rend un emplacement par point, dans l’ordre d’entrée', () => {
    expect(placerEtiquettes([])).toEqual([])
    expect(placerEtiquettes([{ x: 300, y: 80, longueur: 5 }, { x: 150, y: 80, longueur: 5 }])).toHaveLength(2)
  })
})
