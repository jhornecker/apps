import { describe, expect, it } from 'vitest'
import { estId, lienFiche } from '~/utils/ids'
import { RUBRIQUES, rubriquesVisibles } from '~/utils/menu'
import { cheminListe } from '~/utils/ideation'

describe('rubrique Idées (UX-E17)', () => {
  it('se place juste avant le Paramétrage', () => {
    const cles = RUBRIQUES.map((r) => r.cle)
    expect(cles.indexOf('idees')).toBe(cles.indexOf('parametrage') - 1)
  })
  it('une personne sans rôle ne voit que les Idées ; avec un rôle, le menu complet', () => {
    expect(rubriquesVisibles(['architecture', 'budget'], [], true).map((r) => r.cle)).toEqual(['idees'])
    expect(rubriquesVisibles(['architecture', 'budget'], ['lecteur']).map((r) => r.cle)).toContain('idees')
    expect(rubriquesVisibles(['architecture', 'budget'], ['lecteur']).length).toBeGreaterThan(5)
  })
  it('un ID d\'idée est un lien vers sa fiche d\'idée', () => {
    expect(estId('IDE-007')).toBe(true)
    expect(lienFiche('IDE-007')).toBe('/idees/IDE-007')
    expect(lienFiche('INI-001')).toBe('/fiches/INI-001')
  })
  it('la liste n\'envoie que les filtres renseignés', () => {
    expect(cheminListe({ statut: 'a_l_etude', tri: 'votes', enjeu: '', recherche: '' })).toBe('idees?statut=a_l_etude&tri=votes')
    expect(cheminListe({ statut: 'ecartee', tri: 'recentes', enjeu: 'ENJ-01', recherche: ' abc ' })).toBe('idees?statut=ecartee&tri=recentes&enjeu=ENJ-01&recherche=abc')
  })
})
