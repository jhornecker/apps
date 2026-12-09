import { describe, expect, it } from 'vitest'
import { tableauSousEnveloppes, trierGroupe, type EntreeGrilleCampagne } from '../src/index.ts'

// Grille de campagne (UX-E04-F17) : tri d'un groupe ; tableau des sous-enveloppes (F20). Données fictives.
const entree = (id: string, priorite: 'p1' | 'p2' | 'p3', demarrage: `${number}-T${1 | 2 | 3 | 4}` | null, build: number, titre = id): EntreeGrilleCampagne =>
  ({ retenue: { initiative: id, titre, portefeuille: 'dig', montants: { buildExercice: build } }, priorite, demarrage, periode: {} }) as unknown as EntreeGrilleCampagne
const ids = (l: readonly EntreeGrilleCampagne[]) => l.map((e) => e.retenue.initiative)

describe('trierGroupe (RG-VAR-09)', () => {
  const l = [entree('INI-018', 'p3', '2027-T3', 260), entree('INI-012', 'p2', null, 900), entree('INI-006', 'p2', '2027-T1', 1_400), entree('INI-001', 'p1', '2027-T2', 600)]
  it('par défaut : priorité, démarrage (non datées en dernier), ID', () => {
    expect(ids(trierGroupe(l, null))).toEqual(['INI-001', 'INI-006', 'INI-012', 'INI-018'])
  })
  it('sur une colonne, dans les deux sens ; les valeurs nulles restent en dernier', () => {
    expect(ids(trierGroupe(l, { colonne: 'build', sens: 'asc' }))).toEqual(['INI-018', 'INI-001', 'INI-012', 'INI-006'])
    expect(ids(trierGroupe(l, { colonne: 'demarrage', sens: 'desc' }))).toEqual(['INI-018', 'INI-001', 'INI-006', 'INI-012'])
    expect(ids(trierGroupe(l, { colonne: 'demarrage', sens: 'asc' }))).toEqual(['INI-006', 'INI-001', 'INI-018', 'INI-012'])
    expect(ids(trierGroupe(l, { colonne: 'initiative', sens: 'desc' }))).toEqual(['INI-018', 'INI-012', 'INI-006', 'INI-001'])
  })
})

describe('tableauSousEnveloppes (RG-VFI-06)', () => {
  it('deux découpages qui retombent sur chaque colonne ; accompagnement compté en interne', () => {
    const t = tableauSousEnveloppes({ capex: 700, opex: 390, interne: 400, externe: 600, accompagnement: 90 }, { anterieur: 100, exercice: 663.4, report: 326.6 })
    const de = (c: string) => t.find((x) => x.ligne === c)
    expect(de('total_nature')).toMatchObject({ total: 1_090, anterieur: 100, exercice: 663, report: 327 })
    for (const c of ['total', 'anterieur', 'exercice', 'report'] as const) {
      expect((de('capex')?.[c] ?? 0) + (de('opex')?.[c] ?? 0)).toBe(de('total_nature')?.[c])
      expect((de('interne')?.[c] ?? 0) + (de('externe')?.[c] ?? 0)).toBe(de('total_realisation')?.[c])
      expect(de('accompagnement')?.[c]).toBeLessThanOrEqual(de('interne')?.[c] ?? 0)
    }
    expect([de('interne')?.total, de('accompagnement')?.total]).toEqual([490, 90])
  })
  it('vide sans coût', () => {
    expect(tableauSousEnveloppes({ capex: 0, opex: 0, interne: 0, externe: 0, accompagnement: 0 }, { anterieur: 0, exercice: 0, report: 0 })).toEqual([])
  })
})
