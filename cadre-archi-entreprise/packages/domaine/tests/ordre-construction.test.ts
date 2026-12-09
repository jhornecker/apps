import { describe, expect, it } from 'vitest'
import { calculerOrdreConstruction, comparerNoeudsOrdre, type NoeudOrdre } from '../src/index.ts'

const n = (id: string, priorite: NoeudOrdre['priorite'] = 'p2', demarrage: string | null = null): NoeudOrdre => ({ id, priorite, demarrage: demarrage as NoeudOrdre['demarrage'] })
const dep = (source: string, cible: string) => ({ source, cible })
const forme = (o: ReturnType<typeof calculerOrdreConstruction>) => ({
  niveaux: o.niveaux.map((x) => [x.rang, x.groupes.map((g) => g.map((m) => m.id).join('+'))]),
  bloques: o.bloques.map((g) => g.map((m) => m.id).join('+')),
})

describe('calculerOrdreConstruction', () => {
  it('range par plus long chemin de prérequis : rang 1 sans prérequis, puis un rang après le plus tardif', () => {
    const o = calculerOrdreConstruction([n('INI-001'), n('INI-002'), n('INI-003'), n('INI-004')], [dep('INI-002', 'INI-001'), dep('INI-003', 'INI-002'), dep('INI-004', 'INI-001'), dep('INI-003', 'INI-004')], [])
    expect(forme(o)).toEqual({ niveaux: [[1, ['INI-001']], [2, ['INI-002', 'INI-004']], [3, ['INI-003']]], bloques: [] })
  })

  it('isole un cycle dans les bloqués ; ce qui l\'attend passe après lui, rangs resserrés', () => {
    const o = calculerOrdreConstruction(
      [n('INI-001'), n('INI-002'), n('INI-003'), n('INI-004')],
      [dep('INI-002', 'INI-003'), dep('INI-003', 'INI-002'), dep('INI-002', 'INI-001'), dep('INI-004', 'INI-003')],
      [],
    )
    // INI-001 rang 1, le cycle {002, 003} au rang 2 (non affiché), INI-004 au rang 3, resserré en 2.
    expect(forme(o)).toEqual({ niveaux: [[1, ['INI-001']], [2, ['INI-004']]], bloques: ['INI-002+INI-003'] })
  })

  it('regroupe les adhérents de même rang, de proche en proche, sans déplacer un adhérent d\'un autre rang', () => {
    const o = calculerOrdreConstruction(
      [n('INI-001'), n('INI-002'), n('INI-003'), n('INI-004'), n('INI-005')],
      [dep('INI-005', 'INI-001')],
      [{ a: 'INI-001', b: 'INI-002' }, { a: 'INI-002', b: 'INI-003' }, { a: 'INI-004', b: 'INI-005' }],
    )
    expect(forme(o)).toEqual({ niveaux: [[1, ['INI-001+INI-002+INI-003', 'INI-004']], [2, ['INI-005']]], bloques: [] })
  })

  it('trie par priorité, puis démarrage (non placé en dernier), puis ID ; un ensemble se range selon son premier membre', () => {
    const o = calculerOrdreConstruction(
      [n('INI-001', 'p2', '2027-T1'), n('INI-002', 'p1', null), n('INI-003', 'p1', '2027-T3'), n('INI-004', 'p3', '2026-T1'), n('INI-005', 'p1', '2027-T3')],
      [],
      [{ a: 'INI-001', b: 'INI-005' }],
    )
    expect(forme(o).niveaux).toEqual([[1, ['INI-003', 'INI-005+INI-001', 'INI-002', 'INI-004']]])
  })

  it('ignore les arcs vers une initiative absente, les boucles et les doublons ; rien en entrée : rien en sortie', () => {
    const o = calculerOrdreConstruction([n('INI-001'), n('INI-002')], [dep('INI-002', 'INI-001'), dep('INI-002', 'INI-001'), dep('INI-001', 'INI-001'), dep('INI-002', 'INI-009')], [{ a: 'INI-001', b: 'INI-009' }])
    expect(forme(o)).toEqual({ niveaux: [[1, ['INI-001']], [2, ['INI-002']]], bloques: [] })
    expect(calculerOrdreConstruction([], [], [])).toEqual({ niveaux: [], bloques: [] })
  })

  it('sépare deux cycles indépendants et trie leurs membres', () => {
    const o = calculerOrdreConstruction(
      [n('INI-001', 'p3'), n('INI-002', 'p1'), n('INI-003', 'p2'), n('INI-004', 'p2')],
      [dep('INI-001', 'INI-002'), dep('INI-002', 'INI-001'), dep('INI-003', 'INI-004'), dep('INI-004', 'INI-003')],
      [],
    )
    expect(forme(o)).toEqual({ niveaux: [], bloques: ['INI-002+INI-001', 'INI-003+INI-004'] })
  })

  it('le comparateur est un ordre total stable', () => {
    expect(comparerNoeudsOrdre(n('INI-010', 'p1', null), n('INI-009', 'p1', null))).toBeGreaterThan(0)
    expect(comparerNoeudsOrdre(n('INI-001', 'p1', '2026-T4'), n('INI-001', 'p1', '2026-T4'))).toBe(0)
  })
})
