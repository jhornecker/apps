import { describe, expect, it } from 'vitest'
import { calculerConflitsDates, type NoeudDate } from '../src/index.ts'

const n = (id: string, d: string | null): NoeudDate => ({ id, demarrage: d as NoeudDate['demarrage'] })
const dep = (source: string, cible: string) => ({ source, cible })

describe('calculerConflitsDates', () => {
  it('signale un prérequis qui démarre après l\'initiative qui l\'attend, avec l\'écart en trimestres', () => {
    const r = calculerConflitsDates([n('INI-001', '2027-T2'), n('INI-006', '2028-T1')], [dep('INI-001', 'INI-006')], new Set())
    expect(r.conflits).toEqual([{ amont: 'INI-006', aval: 'INI-001', ecart: 3 }])
    expect(r.liensTenus).toBe(0)
    expect(r.pointBloquant).toEqual({ initiative: 'INI-006', touchees: 1 })
  })

  it('compte un lien tenu quand le prérequis démarre avant ou en même temps', () => {
    const r = calculerConflitsDates([n('A', '2027-T2'), n('B', '2027-T2'), n('C', '2026-T4')], [dep('A', 'B'), dep('A', 'C')], new Set())
    expect(r).toEqual({ conflits: [], liensTenus: 2, pointBloquant: null })
  })

  it('ne devine rien : une extrémité non placée n\'est ni tenue ni en conflit', () => {
    const r = calculerConflitsDates([n('A', null), n('B', '2028-T1')], [dep('A', 'B'), dep('B', 'A')], new Set())
    expect(r).toEqual({ conflits: [], liensTenus: 0, pointBloquant: null })
  })

  it('n\'évalue pas un lien interne à une boucle', () => {
    const r = calculerConflitsDates([n('A', '2027-T1'), n('B', '2028-T1')], [dep('A', 'B'), dep('B', 'A')], new Set(['A', 'B']))
    expect(r).toEqual({ conflits: [], liensTenus: 0, pointBloquant: null })
  })

  it('désigne le prérequis qui touche le plus d\'initiatives, trie par écart décroissant puis ID, ignore un lien en double', () => {
    const noeuds = [n('INI-001', '2027-T2'), n('INI-007', '2027-T3'), n('INI-006', '2028-T1'), n('INI-009', '2027-T4')]
    const r = calculerConflitsDates(noeuds, [dep('INI-007', 'INI-006'), dep('INI-001', 'INI-006'), dep('INI-001', 'INI-006'), dep('INI-001', 'INI-009')], new Set())
    expect(r.conflits.map((c) => `${c.amont}>${c.aval}:${c.ecart}`)).toEqual(['INI-006>INI-001:3', 'INI-006>INI-007:2', 'INI-009>INI-001:2'])
    expect(r.pointBloquant).toEqual({ initiative: 'INI-006', touchees: 2 })
  })
})
