import { describe, expect, it } from 'vitest'
import { creerApiTechnologies } from '~/api/technologies'
import { transportMemoire } from '../socle/transport-memoire'

describe('client technologies', () => {
  it('lit l’écran, le détail et la recherche de produits sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiTechnologies(t)
    await api.lireEcranTechnologies({ requete: '' })
    await api.lireEcranTechnologies({ requete: 'tri=fin&sens=desc' })
    await api.lireTechnologie({ id: 'TEC-001' })
    await api.rechercherProduits({ requete: 'nom=Node.js&q=' })
    expect(t.appels).toEqual([
      { methode: 'GET', chemin: 'technologies/ecran' },
      { methode: 'GET', chemin: 'technologies/ecran?tri=fin&sens=desc' },
      { methode: 'GET', chemin: 'technologies/TEC-001' },
      { methode: 'GET', chemin: 'technologies/produits?nom=Node.js&q=' },
    ])
  })

  it('encode l’identifiant d’un chemin', async () => {
    const t = transportMemoire()
    await creerApiTechnologies(t).lireTechnologie({ id: 'a/b c' })
    expect(t.appels[0]?.chemin).toBe('technologies/a%2Fb%20c')
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/creerTechnologie': { id: 'TEC-009' }, 'commandes/synchroniserTechnologies': { produits: [] } })
    const api = creerApiTechnologies(t)
    expect(await api.creerTechnologie({ titre: 'Node', categorie: 'framework', produitEndoflife: 'nodejs', suiviEndoflife: null })).toEqual({ id: 'TEC-009' })
    await api.rattacherTechnologie({ id: 'TEC-009', produitEndoflife: null, suiviEndoflife: 'manuel' })
    await api.enregistrerVersion({ id: 'TEC-009', cycle: '22', suivreSource: true })
    await api.enregistrerVersion({ id: 'TEC-009', cycle: '22', dates: { sortie: '2024-01-01', lts: true }, motif: null })
    await api.positionnerVersion({ id: 'TEC-009', cycle: '22', position: null })
    await api.synchroniserTechnologies()
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/creerTechnologie', { titre: 'Node', categorie: 'framework', produitEndoflife: 'nodejs', suiviEndoflife: null }],
      ['POST', 'commandes/rattacherTechnologie', { id: 'TEC-009', produitEndoflife: null, suiviEndoflife: 'manuel' }],
      ['POST', 'commandes/enregistrerVersion', { id: 'TEC-009', cycle: '22', suivreSource: true }],
      ['POST', 'commandes/enregistrerVersion', { id: 'TEC-009', cycle: '22', dates: { sortie: '2024-01-01', lts: true }, motif: null }],
      ['POST', 'commandes/positionnerVersion', { id: 'TEC-009', cycle: '22', position: null }],
      ['POST', 'commandes/synchroniserTechnologies', {}],
    ])
  })
})
