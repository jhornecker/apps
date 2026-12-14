import { describe, expect, it } from 'vitest'
import { resoudreCommande } from '../../app/api/commande-chemin'
import { CHEMINS_COMMANDES } from '../../app/api/genere/chemins-commandes'

// UX-E18-F11/F13 : le transport envoie chaque commande sur son chemin par ressource.
describe('résolution des chemins de commandes', () => {
  it('PATCH : la valeur du chemin sort du corps', () => {
    expect(resoudreCommande('commandes/modifierLot', 'POST', { lot: 'INI-001-L1', titre: 'Socle' })).toEqual({ chemin: 'work-packages/INI-001-L1', methode: 'PATCH', corps: { titre: 'Socle' } })
  })
  it('geste : dernier segment du chemin', () => {
    expect(resoudreCommande('commandes/deciderAdr', 'POST', { id: 'ADR-004', issue: 'accepte' })).toEqual({ chemin: 'decisions/adr/ADR-004/decide', methode: 'POST', corps: { issue: 'accepte' } })
  })
  it('DELETE : pas de corps', () => {
    expect(resoudreCommande('commandes/retirerDependance', 'POST', { source: 'INI-001', cible: 'INI-002' })).toEqual({ chemin: 'initiatives/INI-001/dependencies/INI-002', methode: 'DELETE', corps: undefined })
  })
  it('deux paramètres de chemin', () => {
    expect(resoudreCommande('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'x' }).chemin).toBe('adherences/INI-001/INI-002/qualify')
  })
  it('commande hors table, lecture ou valeur de chemin absente : chemin inchangé', () => {
    expect(resoudreCommande('commandes/importerDocuments', 'POST', { nom: 'a' }).chemin).toBe('commandes/importerDocuments')
    expect(resoudreCommande('objets/INI-001', 'POST', {}).chemin).toBe('objets/INI-001')
    expect(resoudreCommande('commandes/modifierLot', 'POST', { titre: 'x' }).chemin).toBe('commandes/modifierLot')
  })
  it('la table est celle du catalogue (plus de 150 commandes)', () => {
    expect(Object.keys(CHEMINS_COMMANDES).length).toBeGreaterThan(150)
  })
})
