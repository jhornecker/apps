// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cleCouple, COUPLES_INITIATIVES, idesProches, motsDe, type IdeePossible } from '~/utils/rapprochement-simule'

const idee = (id: string, titre: string, enjeux: string[] = []): IdeePossible => ({ id, titre, statut: 'a_l_etude', votes: 3, demandeur: 'x', enjeux })

describe('rapprochement simulé', () => {
  it('retrouve les mots malgré accents et pluriels', () => {
    expect(motsDe('Prévoir les ruptures de rayon')).toEqual(expect.arrayContaining(['ruptur']))
    expect(motsDe('rupture')).toEqual(motsDe('ruptures'))
  })
  it('propose une idée très proche (deux mots communs) et ignore les idées sans rapport', () => {
    const autres = [idee('IDE-007', 'Prévenir les ruptures en magasin par prévision IA'), idee('IDE-004', 'Application de covoiturage des salariés')]
    const r = idesProches('Prévoir les ruptures de rayon par prévision des ventes', [], autres)
    expect(r.map((i) => i.id)).toEqual(['IDE-007'])
    expect(r[0]?.proximite).toBe('tres')
  })
  it('un seul mot commun ne suffit pas sans enjeu commun', () => {
    const autres = [idee('IDE-001', 'Prévision des ventes par magasin', ['ENJ-01'])]
    expect(idesProches('Ventes en ligne', [], autres)).toEqual([])
    expect(idesProches('Ventes en ligne', ['ENJ-01'], autres)).toHaveLength(1)
  })
  it('la clé d\'un couple ne dépend pas de l\'ordre', () => {
    expect(cleCouple('INI-006', 'INI-001')).toBe('INI-001|INI-006')
    expect(COUPLES_INITIATIVES.every((c) => c.cle === cleCouple(c.a, c.b))).toBe(true)
  })
})
