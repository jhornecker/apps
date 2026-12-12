import { describe, expect, it } from 'vitest'
import { creerApiRoadmap } from '~/api/roadmap'
import { transportMemoire } from '../socle/transport-memoire'

describe('client roadmap et lots', () => {
  it('lit la roadmap, les lots d’une initiative et la liste des lots', async () => {
    const t = transportMemoire()
    const api = creerApiRoadmap(t)
    await api.lireRoadmap({ requete: '' })
    await api.lireRoadmap({ requete: 'vue=dependances&exercice=EXE-2027' })
    await api.lireLotsInitiative({ id: 'INI-009' })
    await api.listerLots()
    await api.listerLots({ initiative: 'INI-009' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET roadmap/vues',
      'GET roadmap/vues?vue=dependances&exercice=EXE-2027',
      'GET objets/INI-009/lots',
      'GET lots',
      'GET lots?initiative=INI-009',
    ])
  })

  it('exporte la roadmap et écrit les lots en POST avec le corps reçu', async () => {
    const fichier = { nom: 'roadmap.pptx', type: 'application/octet-stream', contenuBase64: 'AA==' }
    const t = transportMemoire({ 'commandes/exporterRoadmap': fichier })
    const api = creerApiRoadmap(t)
    expect(await api.exporterRoadmap({ exercice: 'EXE-2027', nonRetenues: true })).toEqual(fichier)
    await api.exporterRoadmap({ annee: 2027 })
    await api.ajouterLot({ initiative: 'INI-009', titre: 'Lot', dureeTrimestres: 2 })
    await api.modifierLot({ lot: 'INI-009-L1', demarrage: null })
    await api.changerStatutLot({ lot: 'INI-009-L1', vers: 'en_cours' })
    await api.supprimerLot({ lot: 'INI-009-L1' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/exporterRoadmap', { exercice: 'EXE-2027', nonRetenues: true }],
      ['POST', 'commandes/exporterRoadmap', { annee: 2027 }],
      ['POST', 'commandes/ajouterLot', { initiative: 'INI-009', titre: 'Lot', dureeTrimestres: 2 }],
      ['POST', 'commandes/modifierLot', { lot: 'INI-009-L1', demarrage: null }],
      ['POST', 'commandes/changerStatutLot', { lot: 'INI-009-L1', vers: 'en_cours' }],
      ['POST', 'commandes/supprimerLot', { lot: 'INI-009-L1' }],
    ])
  })
})
