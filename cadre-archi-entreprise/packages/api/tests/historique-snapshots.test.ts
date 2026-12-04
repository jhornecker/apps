import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, decideur: { id: 'c.bernard', roles: ['decideur'] },
  porteur: { id: 'm.martin', roles: ['porteur'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] }

const demarrer = async (extensions: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions,
      compositions: new DepotDocumentsFigesMemoire(), cliches: new DepotDocumentsFigesMemoire(),
    },
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { post, get, horloge }
}

describe('API historique et snapshots : extension Budget active', () => {
  it('historique par objet, snapshot d’ouverture, prise, comparaison, restauration, acte', async () => {
    const h = await demarrer(['architecture', 'budget'])
    expect((await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })).statusCode).toBe(200)
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000 })

    // Le snapshot d'ouverture est officiel et ne se restaure pas.
    const liste0 = await h.get('/budget/exercices/EXE-2027/snapshots', 'lecteur')
    expect(liste0.statusCode).toBe(200)
    expect(liste0.json().snapshots).toHaveLength(1)
    expect(liste0.json().snapshots[0]).toMatchObject({ nature: 'ouverture_exercice', officiel: true, restaurable: false })

    // Prise manuelle puis modification de l'enveloppe.
    const pris = await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Avant le comité' })
    expect(pris.statusCode).toBe(200)
    const id = pris.json().id as string
    expect(pris.json()).toMatchObject({ nature: 'manuel', officiel: false })
    h.horloge.avancer(60)
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 8_000_000 })

    const histo = await h.get('/objets/EXE-2027/historique', 'lecteur')
    expect(histo.statusCode).toBe(200)
    expect(histo.json()[0].note).toMatchObject({ action: 'definirParametresExercice' })
    expect((await h.get('/objets/EXE-2027/historique?limite=1')).json()).toHaveLength(1)
    expect((await h.get('/objets/EXE-2027/versions')).json()[0]).toHaveProperty('note')

    const campagne = await h.get('/budget/exercices/EXE-2027/historique', 'lecteur')
    expect(campagne.statusCode).toBe(200)
    expect(campagne.json()).toHaveProperty('depuisDernierSnapshot')

    expect((await h.get(`/budget/snapshots/${id}/comparaison`, 'lecteur')).statusCode).toBe(200)
    const apercu = await h.get(`/budget/snapshots/${id}/restauration`, 'lecteur')
    expect(apercu.statusCode).toBe(200)
    expect(apercu.json().snapshot.id).toBe(id)

    // /cliches enrichi.
    const cliches = (await h.get('/cliches', 'lecteur')).json() as { id: string; nature: string; officiel: boolean; exercice: string | null }[]
    expect(cliches.find((c) => c.id === id)).toMatchObject({ nature: 'manuel', officiel: false, exercice: 'EXE-2027' })

    // Restauration : rôle lecteur refusé, architecte accepté.
    expect((await h.post('restaurerSnapshot', { id }, 'lecteur')).statusCode).toBe(403)
    const resto = await h.post('restaurerSnapshot', { id })
    expect(resto.statusCode).toBe(200)
    expect(resto.json().enveloppes).toBe(1)
    expect((await h.get('/budget/exercices/EXE-2027')).json().synthese.detail.enveloppe).toBe(7_200_000)

    // Acte : séance requise, puis décision d'arbitrage.
    expect((await h.post('acterSnapshot', { id, seance: 'INS-404', titre: 'Arbitrage' })).statusCode).toBe(404)
    expect((await h.post('acterSnapshot', { id, seance: 'INS-001', titre: '' })).statusCode).toBe(400)
    expect((await h.post('acterSnapshot', { id, seance: 'INS-001', titre: 'x', inconnu: 1 })).statusCode).toBe(400)
    expect((await h.get('/budget/exercices/EXE-2027/arbitrages')).json()).toEqual([])
    expect((await h.get('/budget/exercices/n-importe-quoi/snapshots')).statusCode).toBe(400)
    expect((await h.get('/budget/snapshots/CLI-2099-99/comparaison')).statusCode).toBe(404)
  })

  it('prendre un snapshot : nom vide refusé, lecteur et porteur refusés', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    expect((await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: '  ' })).statusCode).toBe(400)
    expect((await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'x' }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('acterSnapshot', { id: 'CLI-2027-01', seance: 'INS-001', titre: 'x' }, 'lecteur')).statusCode).toBe(403)
  })
})

describe('API historique et snapshots : extension Budget inactive, aucune trace', () => {
  it('commandes et lectures budget répondent extension_inactive ; /cliches masque les champs budget', async () => {
    const h = await demarrer(['architecture'])
    for (const [usecase, corps] of [['prendreSnapshot', { exercice: 'EXE-2027', nom: 'x' }], ['restaurerSnapshot', { id: 'CLI-2026-01' }], ['acterSnapshot', { id: 'CLI-2026-01', seance: 'INS-001', titre: 'x' }]] as const) {
      const r = await h.post(usecase, corps)
      expect(r.statusCode, usecase).toBe(422)
      expect(r.json().erreur.code, usecase).toBe('extension_inactive')
    }
    for (const url of ['/budget/exercices/EXE-2027/historique', '/budget/exercices/EXE-2027/snapshots', '/budget/exercices/EXE-2027/arbitrages', '/budget/snapshots/CLI-2026-01/comparaison', '/budget/snapshots/CLI-2026-01/restauration']) {
      const r = await h.get(url)
      expect(r.statusCode, url).toBe(422)
      expect(r.json().erreur.code, url).toBe('extension_inactive')
    }
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    expect((await h.get('/objets/INI-001/historique')).statusCode).toBe(200)
    expect((await h.get('/cliches')).json()).toEqual([])
  })
})
