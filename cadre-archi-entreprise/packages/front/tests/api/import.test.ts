import { describe, expect, it } from 'vitest'
import { creerApiImport } from '~/api/import'
import { transportMemoire } from '../socle/transport-memoire'

describe('client import et lots d’écriture', () => {
  it('lit les lots d’import et d’écriture, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiImport(t)
    await api.lireLotsImport()
    await api.lireLotImport({ id: 'LOT-1' })
    await api.lireLotImport({ id: 'a/b' })
    await api.lireLotsEcriture()
    await api.lireLotEcriture({ id: 'LOT-2' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET import/lots', 'GET import/lots/LOT-1', 'GET import/lots/a%2Fb', 'GET lots-ecriture', 'GET lots-ecriture/LOT-2',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiImport(t)
    await api.importerDocuments({ nom: 'a.xlsx', contenuBase64: 'AA==' })
    await api.extraireDepuisDocuments({ documents: [{ nom: 'a.pptx', contenuBase64: 'AA==' }], types: ['capacite'] })
    await api.validerObjetImporte({ lot: 'LOT-1', cle: 'k1' })
    await api.validerObjetsImportes({ lot: 'LOT-1', cles: ['k1', 'k2'] })
    await api.rejeterObjetImporte({ lot: 'LOT-1', cle: 'k3' })
    await api.qualifierDepuisEdb({ id: 'INI-001', documents: [{ nom: 'EDB', nature: 'edb', texte: 'x' }] })
    await api.validerLot({ id: 'LOT-2', vu: { modifieLe: '2027-01-01T00:00:00.000Z', operations: 3 } })
    await api.appliquerLot({ id: 'LOT-2' })
    await api.refuserLot({ id: 'LOT-2' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/importerDocuments', { nom: 'a.xlsx', contenuBase64: 'AA==' }],
      ['POST', 'commandes/extraireDepuisDocuments', { documents: [{ nom: 'a.pptx', contenuBase64: 'AA==' }], types: ['capacite'] }],
      ['POST', 'commandes/validerObjetImporte', { lot: 'LOT-1', cle: 'k1' }],
      ['POST', 'commandes/validerObjetsImportes', { lot: 'LOT-1', cles: ['k1', 'k2'] }],
      ['POST', 'commandes/rejeterObjetImporte', { lot: 'LOT-1', cle: 'k3' }],
      ['POST', 'commandes/qualifierDepuisEdb', { id: 'INI-001', documents: [{ nom: 'EDB', nature: 'edb', texte: 'x' }] }],
      ['POST', 'commandes/validerLot', { id: 'LOT-2', vu: { modifieLe: '2027-01-01T00:00:00.000Z', operations: 3 } }],
      ['POST', 'commandes/appliquerLot', { id: 'LOT-2' }],
      ['POST', 'commandes/refuserLot', { id: 'LOT-2' }],
    ])
  })
})
