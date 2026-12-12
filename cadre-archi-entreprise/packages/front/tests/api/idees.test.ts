import { describe, expect, it } from 'vitest'
import { creerApiIdees } from '~/api/idees'
import { transportMemoire } from '../socle/transport-memoire'

describe('client idées', () => {
  it('lit les idées sur les bons chemins, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiIdees(t)
    await api.lireListeIdees({ requete: 'statut=a_l_etude&tri=votes' })
    await api.lireFicheIdee({ id: 'IDE-001' })
    await api.lireFicheIdee({ id: 'a/b' })
    await api.lireEnjeuxIdees()
    await api.lireMatchsIdees()
    await api.lireCartesMatcher({ nombre: 10 })
    await api.lireParametrageIdees()
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET idees?statut=a_l_etude&tri=votes',
      'GET idees/IDE-001',
      'GET idees/a%2Fb',
      'GET idees/enjeux',
      'GET idees/mes-matchs',
      'GET idees/matcher?nombre=10',
      'GET parametrage/idees',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/deposerIdee': { id: 'IDE-002' }, 'commandes/incorporerIdee': { initiative: 'INI-009' } })
    const api = creerApiIdees(t)
    expect(await api.deposerIdee({ titre: 'x', corps: 'y', enjeux: ['ENJ-01'] })).toEqual({ id: 'IDE-002' })
    expect(await api.incorporerIdee({ id: 'IDE-002', titre: 'x', portefeuille: 'digital', categorie: 'projet' })).toEqual({ initiative: 'INI-009' })
    await api.soutenirIdee({ id: 'IDE-002' })
    await api.passerIdee({ id: 'IDE-002', passee: true })
    await api.commenterIdee({ id: 'IDE-002', texte: 'bien' })
    await api.ecarterIdee({ id: 'IDE-002', motif: 'doublon', explication: null, rattacheeA: 'IDE-001' })
    await api.remettreALEtude({ id: 'IDE-002' })
    await api.archiverIdees({ ids: ['IDE-002'] })
    await api.restaurerIdee({ id: 'IDE-002' })
    await api.supprimerIdee({ id: 'IDE-002', motif: 'test' })
    await api.modifierParametrageIdees({ dureeVieJours: 180, rappelJours: 14 })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/deposerIdee', { titre: 'x', corps: 'y', enjeux: ['ENJ-01'] }],
      ['POST', 'commandes/incorporerIdee', { id: 'IDE-002', titre: 'x', portefeuille: 'digital', categorie: 'projet' }],
      ['POST', 'commandes/soutenirIdee', { id: 'IDE-002' }],
      ['POST', 'commandes/passerIdee', { id: 'IDE-002', passee: true }],
      ['POST', 'commandes/commenterIdee', { id: 'IDE-002', texte: 'bien' }],
      ['POST', 'commandes/ecarterIdee', { id: 'IDE-002', motif: 'doublon', explication: null, rattacheeA: 'IDE-001' }],
      ['POST', 'commandes/remettreALEtude', { id: 'IDE-002' }],
      ['POST', 'commandes/archiverIdees', { ids: ['IDE-002'] }],
      ['POST', 'commandes/restaurerIdee', { id: 'IDE-002' }],
      ['POST', 'commandes/supprimerIdee', { id: 'IDE-002', motif: 'test' }],
      ['POST', 'commandes/modifierParametrageIdees', { dureeVieJours: 180, rappelJours: 14 }],
    ])
  })
})
