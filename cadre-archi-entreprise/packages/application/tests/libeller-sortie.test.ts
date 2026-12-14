import { describe, expect, it } from 'vitest'
import { libelleChoix, libeller } from '../src/chat/modele/libeller-sortie.ts'

describe('libeller (libellés à côté des codes dans les sorties de l\'assistant)', () => {
  it('ajoute le libellé du statut selon le type et le type de l\'objet', () => {
    expect(libeller({ id: 'INI-001', type: 'initiative', titre: 'Portail', statut: 'en_instruction' })).toEqual({
      id: 'INI-001', type: 'initiative', typeLibelle: 'Initiative', titre: 'Portail', statut: 'en_instruction', statutLibelle: 'En instruction',
    })
  })
  it('précise le type d\'une instance', () => {
    const r = libeller({ lignes: [{ id: 'INS-03', type: 'instance', statut: 'planifiee', typeInstance: 'comite_mep' }] }) as { lignes: Record<string, unknown>[] }
    expect(r.lignes[0]).toMatchObject({ typeInstanceLibelle: 'Comité de mise en production', statutLibelle: 'Planifiée', typeLibelle: 'Instance (revue, comité)' })
  })
  it('descend dans les liens (cible, source) et les priorités P1', () => {
    const r = libeller({ sortants: [{ cible: { id: 'APP-001', type: 'application', statut: 'cible' } }], priorite: 'p1' }) as { sortants: { cible: { statutLibelle: string } }[]; prioriteLibelle: string }
    expect(r.sortants[0]?.cible.statutLibelle).toBe('Cible')
    expect(r.prioriteLibelle).toBe('P1 (priorité haute)')
  })
  it('n\'invente rien pour un code inconnu et ne touche pas aux valeurs', () => {
    expect(libeller({ type: 'inconnu', statut: 'zzz', texte: 'comite_mep' })).toEqual({ type: 'inconnu', statut: 'zzz', texte: 'comite_mep' })
  })
  it('met en mots les choix cliquables écrits comme des codes', () => {
    expect(['nouveau_produit', 'evolution', 'APP-001 · Dossier patient', 'haute'].map(libelleChoix)).toEqual(['Nouveau produit', 'Évolution', 'APP-001 · Dossier patient', 'Haute'])
  })
})
