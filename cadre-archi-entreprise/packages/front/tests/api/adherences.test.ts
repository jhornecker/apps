import { describe, expect, it } from 'vitest'
import { creerApiAdherences } from '~/api/adherences'
import { transportMemoire } from '../socle/transport-memoire'

describe('client adhérences et dépendances', () => {
  it('lit la matrice, l’ordre et les dépendances sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiAdherences(t)
    await api.lireMatriceAdherences({ requete: '' })
    await api.lireMatriceAdherences({ requete: 'portee=lots&portefeuilles=digital' })
    await api.lireOrdreConstruction()
    await api.lireDependancesNonTenues({})
    await api.lireDependancesNonTenues({ portefeuille: 'digital', origine: '' })
    await api.lireDependancesNonTenues({ portefeuille: 'digital', origine: 'sdsi' })
    await api.lireDependancesInitiative({ id: 'INI-001' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET adherences/matrice',
      'GET adherences/matrice?portee=lots&portefeuilles=digital',
      'GET adherences/ordre',
      'GET dependances/non-tenues',
      'GET dependances/non-tenues?portefeuille=digital',
      'GET dependances/non-tenues?portefeuille=digital&origine=sdsi',
      'GET objets/INI-001/dependances',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/proposerQualificationAdherence': { proposition: null, raison: 'indisponible' } })
    const api = creerApiAdherences(t)
    await api.qualifierAdherence({ a: 'INI-001', b: 'INI-002', qualification: 'voisinage' })
    await api.qualifierAdherence({ a: 'INI-001', b: 'INI-002', qualification: 'dependance', sens: 'a_depend_de_b', nature: 'fin_debut', criticite: 'bloquante', aConfirmer: true, justification: null })
    expect(await api.proposerQualificationAdherence({ a: 'INI-001', b: 'INI-002', exclure: [{ qualification: 'doublon' }] })).toEqual({ proposition: null, raison: 'indisponible' })
    await api.abandonnerInitiative({ initiative: 'INI-001', autre: 'INI-002', motif: 'doublon' })
    await api.declarerDependance({ source: 'INI-001-L1', cible: 'INI-002', nature: 'livrable', criticite: 'souhaitable', livrableAttendu: 'API' })
    await api.retirerDependance({ source: 'INI-001-L1', cible: 'INI-002' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage' }],
      ['POST', 'commandes/qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'dependance', sens: 'a_depend_de_b', nature: 'fin_debut', criticite: 'bloquante', aConfirmer: true, justification: null }],
      ['POST', 'commandes/proposerQualificationAdherence', { a: 'INI-001', b: 'INI-002', exclure: [{ qualification: 'doublon' }] }],
      ['POST', 'commandes/abandonnerInitiative', { initiative: 'INI-001', autre: 'INI-002', motif: 'doublon' }],
      ['POST', 'commandes/declarerDependance', { source: 'INI-001-L1', cible: 'INI-002', nature: 'livrable', criticite: 'souhaitable', livrableAttendu: 'API' }],
      ['POST', 'commandes/retirerDependance', { source: 'INI-001-L1', cible: 'INI-002' }],
    ])
  })
})
