import { describe, expect, it } from 'vitest'
import { libelleChoix, libeller, titrer } from '../src/chat/modele/libeller-sortie.ts'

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

describe('titrer (titre à côté des identifiants seuls)', () => {
  const resoudre = async (id: string): Promise<{ titre: string; code?: string } | null> =>
    id === 'REG-INT-03' ? { titre: 'Pas de lien direct' } : id === 'ENJ-04' ? { titre: 'Rendez-vous en ligne', code: 'O1.1' } : null
  it('ajoute le titre, le code d\'écran d\'un enjeu, et laisse le reste', async () => {
    const r = (await titrer({ extrait: { regle: 'REG-INT-03', concerne: 'APP-999', enjeu: 'ENJ-04' }, id: 'NC-001', liste: ['REG-INT-03', 'APP-999'] }, resoudre)) as { extrait: Record<string, unknown>; listeTitres: unknown }
    expect(r.extrait).toMatchObject({ regleTitre: 'Pas de lien direct', enjeuTitre: 'Rendez-vous en ligne', enjeuCodeEcran: 'O1.1' })
    expect(r.extrait['concerneTitre']).toBeUndefined()
    expect(r.listeTitres).toEqual({ 'REG-INT-03': 'Pas de lien direct' })
  })
  it('ne fait rien sans identifiant seul', async () => {
    const v = { id: 'INI-001', titre: 'x' }
    expect(await titrer(v, resoudre)).toBe(v)
  })
})
