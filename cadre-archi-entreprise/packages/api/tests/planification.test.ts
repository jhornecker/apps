import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      compositions: new DepotDocumentsFigesMemoire(),
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })


describe('planification (L4-E04-F01)', () => {
  it('lit blocs, bac, insights et fenêtre d’un scénario, l’année se règle par la requête', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('creerInitiative', { titre: 'ERP', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' })
    await post('creerScenario', { portefeuille: 'digital', titre: 'Scénario A' })
    await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T3', duree: 2 })
    const r = await get('/planification/SCN-001', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({
      scenario: { id: 'SCN-001', statut: 'brouillon' }, modifiable: false, fenetre: { annee: 2027 }, lignes: 1,
      initiatives: [{ initiative: 'INI-001', debut: '2027-T3', duree: 2, fin: '2027-T4', ligne: 0 }],
      bac: [{ cle: 'INI-002', souhaite: '2027-T1' }], etatRoadmap: 'simulee',
    })
    expect(r.json().insights.bandeau[0]).toEqual({ code: 'placees', ton: 'neutre', params: { placees: 1, total: 2 } })
    expect((await get('/planification/SCN-001?annee=2028')).json()).toMatchObject({ modifiable: true, fenetre: { annee: 2028, trimestres: ['2028-T1', '2028-T2', '2028-T3', '2028-T4', '2029-T1', '2029-T2', '2029-T3', '2029-T4'] } })
  })
  it('refus : introuvable, identifiant ou année invalides, non authentifié', async () => {
    expect((await get('/planification/SCN-099')).statusCode).toBe(404)
    expect((await get('/planification/..%2Fx')).statusCode).toBe(400)
    expect((await get('/planification/SCN-001?annee=1500')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/planification/SCN-001' })).statusCode).toBe(401)
  })
})
