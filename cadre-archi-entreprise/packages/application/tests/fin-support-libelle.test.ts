import { describe, expect, it } from 'vitest'
import { delaiEnClair, niveauEnClair } from '../src/requetes/fin-support.ts'

// Rejeu du 16 décembre (Q25) : un seul libellé pour la fin de support, le délai en clair.
describe('délai de fin de support', () => {
  it('se dit en mois sous deux ans, en années ensuite', () => {
    expect(delaiEnClair('2027-03-31', '2026-12-16')).toBe('dans 3 mois')
    expect(delaiEnClair('2029-03-31', '2026-12-16')).toBe('dans 2 ans')
    expect(delaiEnClair('2026-11-30', '2026-12-16')).toBe('depuis moins d\'un mois')
  })
})

describe('niveau en clair d’une version de technologie', () => {
  it('porte le délai sous deux ans, comme la liste des applications', () => {
    expect(niveauEnClair('moins_de_2_ans', 'dans 3 mois')).toBe('fin de support dans 3 mois')
    expect(niveauEnClair('hors_support', 'depuis 2 ans')).toBe('hors support')
  })
})
