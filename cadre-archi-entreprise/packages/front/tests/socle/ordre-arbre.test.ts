// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { InitiativeOrdonneeApi, OrdreConstructionApi } from '~/utils/adherences'
import { calculerArbre, liees, lignes, tronquer } from '~/utils/ordre-arbre'

const i = (id: string, titre: string, priorite: InitiativeOrdonneeApi['priorite'], demarrage: string | null, attend: string[] = []): InitiativeOrdonneeApi => ({ id, titre, priorite, demarrage, attend })
// Même forme que l'exemple statique du faux serveur (copié : le front ne référence pas `packages/maquette`).
const ORDRE_CONSTRUCTION_STATIQUE: OrdreConstructionApi = {
  niveaux: [
    { rang: 1, elements: [{ type: 'ensemble', motif: 'adherence', initiatives: [i('INI-004', 'Facturation électronique', 'p1', '2026-T3'), i('INI-003', 'Bus', 'p1', '2026-T4')] }] },
    { rang: 2, elements: [{ type: 'ensemble', motif: 'adherence', initiatives: [i('INI-001', 'Portail', 'p1', '2027-T2', ['INI-006']), i('INI-007', 'Entrepôt', 'p2', '2027-T3', ['INI-006'])] }] },
  ],
  bloques: [{ motif: 'cycle_dependances', initiatives: [i('INI-002', 'ERP', 'p1', '2028-T1', ['INI-003', 'INI-006']), i('INI-006', 'Référentiel', 'p2', '2028-T1', ['INI-002'])] }],
  conflits: [],
  liensTenus: 0,
  pointBloquant: null,
  sansLien: [],
}

describe('arbre de l\'ordre de construction (maquette)', () => {
  const arbre = calculerArbre(ORDRE_CONSTRUCTION_STATIQUE, () => 220)
  it('place le groupe bloqué juste avant le premier niveau qui attend l\'un de ses membres', () => {
    expect(lignes(ORDRE_CONSTRUCTION_STATIQUE).map((l) => (l.type === 'bloque' ? 'bloque' : l.rang))).toEqual([1, 'bloque', 2])
  })
  it('déduit une flèche par dépendance de la vue, en rouge dans la boucle', () => {
    const f = arbre.fleches.map((x) => `${x.de}>${x.vers}${x.rouge ? '!' : ''}`).sort()
    expect(f).toEqual(['INI-002>INI-006!', 'INI-003>INI-002', 'INI-006>INI-001', 'INI-006>INI-002!', 'INI-006>INI-007'].sort())
  })
  it('range les cases dans des cadres sans qu\'elles se chevauchent, et garde les étiquettes dans leur cadre', () => {
    expect(arbre.cartes).toHaveLength(6)
    for (const a of arbre.cartes) for (const b of arbre.cartes) if (a.id < b.id && a.ligne === b.ligne) expect(Math.abs(a.x - b.x)).toBeGreaterThan(200)
    for (const c of arbre.cadres) {
      const e = c.etiquette ?? { x: Number.NaN, l: Number.NaN }
      expect(e.x).toBeGreaterThanOrEqual(c.x)
      expect(e.x + e.l).toBeLessThanOrEqual(c.x + c.l)
    }
  })
  it('liste les initiatives liées et tronque les titres', () => {
    expect([...liees(arbre, 'INI-006')].sort()).toEqual(['INI-001', 'INI-002', 'INI-006', 'INI-007'])
    expect(tronquer('abcdef', 4)).toBe('abc…')
    expect(tronquer('abc', 4)).toBe('abc')
  })

  describe('conflits de dates et initiatives sans lien', () => {
    const ordre: OrdreConstructionApi = {
      ...ORDRE_CONSTRUCTION_STATIQUE,
      bloques: [],
      niveaux: [
        { rang: 1, elements: [{ type: 'initiative', initiative: i('INI-006', 'Référentiel', 'p2', '2028-T1') }] },
        { rang: 2, elements: [{ type: 'initiative', initiative: i('INI-001', 'Portail', 'p1', '2027-T2', ['INI-006']) }, { type: 'initiative', initiative: i('INI-005', 'Autre', 'p2', '2029-T1', ['INI-006']) }] },
      ],
      conflits: [{ amont: 'INI-006', aval: 'INI-001', ecart: 3 }],
      liensTenus: 1,
      pointBloquant: { initiative: 'INI-006', touchees: 1 },
      sansLien: [i('INI-009', 'Veille', 'p3', null)],
    }
    it('marque la flèche en conflit (écart du serveur, étiquette posée) et la case de l\'aval, pas les liens tenus', () => {
      const a = calculerArbre(ordre, () => 220)
      const f = Object.fromEntries(a.fleches.map((x) => [`${x.de}>${x.vers}`, x]))
      expect(f['INI-006>INI-001']?.conflit).toBe(3)
      expect(f['INI-006>INI-001']?.etiquette).not.toBeNull()
      expect(f['INI-006>INI-005']?.conflit).toBeNull()
      expect(f['INI-006>INI-005']?.etiquette).toBeNull()
      expect(a.cartes.filter((c) => c.enConflit).map((c) => c.id)).toEqual(['INI-001'])
    })
    it('ne montre les initiatives sans lien que sur demande, dans une rangée à part', () => {
      expect(calculerArbre(ordre, () => 220).cartes.map((c) => c.id)).not.toContain('INI-009')
      const a = calculerArbre(ordre, () => 220, true)
      expect(a.cartes.map((c) => c.id)).toContain('INI-009')
      expect(a.rangees.at(-1)?.type).toBe('sans_lien')
      expect(a.fleches).toHaveLength(2)
    })
  })
})
