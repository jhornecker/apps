import { describe, expect, it } from 'vitest'
import { creerApiDonneesMaitres } from '~/api/donnees-maitres'
import { transportMemoire } from '../socle/transport-memoire'

describe('client données maîtres', () => {
  it('lit la liste (critères déjà encodés) et la fiche', async () => {
    const t = transportMemoire()
    const api = creerApiDonneesMaitres(t)
    await api.listerDonneesMaitres({ requete: '' })
    await api.listerDonneesMaitres({ requete: 'q=cli&statut=toutes' })
    await api.lireDonneeMaitre({ id: 'DM-01' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual(['GET master-data', 'GET master-data?q=cli&statut=toutes', 'GET master-data/DM-01'])
  })
  it('envoie une commande par opération, sans logique', async () => {
    const t = transportMemoire()
    const api = creerApiDonneesMaitres(t)
    const contenu = { elements: [], relations: [] }
    await api.creerDonneeMaitre({ titre: 'Client', domaine: 'Ventes', resume: 'r' })
    await api.modifierDonneeMaitre({ id: 'DM-01', domaine: 'Finance' })
    await api.enregistrerCirculation({ id: 'DM-01', face: 'cible', revision: 2, contenu, maitres: ['APP-003'] })
    await api.retirerCibleCirculation({ id: 'DM-01' })
    await api.proposerMiseEnPageCirculation({ id: 'DM-01', contenu, consigne: 'à droite' })
    await api.reconstruireCirculationDepuisFichier({ id: 'DM-01', fichier: 'iVBORw==', diapositive: 2, consigne: 'sans légende' })
    await api.retirerDonneeMaitre({ id: 'DM-01' })
    await api.restaurerDonneeMaitre({ id: 'DM-01' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/creerDonneeMaitre', { titre: 'Client', domaine: 'Ventes', resume: 'r' }],
      ['POST', 'commandes/modifierDonneeMaitre', { id: 'DM-01', domaine: 'Finance' }],
      ['POST', 'commandes/enregistrerCirculation', { id: 'DM-01', face: 'cible', revision: 2, contenu, maitres: ['APP-003'] }],
      ['POST', 'commandes/retirerCibleCirculation', { id: 'DM-01' }],
      ['POST', 'commandes/proposerMiseEnPageCirculation', { id: 'DM-01', contenu, consigne: 'à droite' }],
      ['POST', 'commandes/reconstruireCirculationDepuisFichier', { id: 'DM-01', fichier: 'iVBORw==', diapositive: 2, consigne: 'sans légende' }],
      ['POST', 'commandes/retirerDonneeMaitre', { id: 'DM-01' }],
      ['POST', 'commandes/restaurerDonneeMaitre', { id: 'DM-01' }],
    ])
  })
})
