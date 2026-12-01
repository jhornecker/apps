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


describe('roadmap agrégée (L4-E09)', () => {
  const jeu = async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('creerInitiative', { titre: 'ERP', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' })
    await post('creerScenario', { portefeuille: 'digital', titre: 'Scénario A' })
    await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T3', duree: 2 })
  }
  it('lit les bandes, l’état calculé, les filtres et la sélection affichée', async () => {
    await jeu()
    const r = await get('/roadmap/vues?selection=digital:SCN-001', 'lecteur')
    expect(r.statusCode).toBe(200)
    const v = r.json()
    expect(v).toMatchObject({ etat: 'simulee', fenetre: { annee: 2027 }, filtres: { origine: null, maturite: null }, affichees: 1, total: 1, selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] })
    expect(v.bandes[0].barres[0]).toMatchObject({ initiative: 'INI-001', debut: '2027-T3', duree: 2, maturite: 'indicative', losanges: [], pointille: false })
    expect(v.insights.simplifiee.bandeau[0]).toEqual({ code: 'roadmap_initiatives', ton: 'neutre', params: { n: 1, portefeuilles: 1 } })
  })
  it('filtres, sélection simulée et année passent par la requête', async () => {
    await jeu()
    expect((await get('/roadmap/vues?selection=digital:SCN-001&maturite=macro')).json()).toMatchObject({ affichees: 0, total: 1 })
    expect((await get('/roadmap/vues?origine=metier&annee=2028')).json()).toMatchObject({ fenetre: { annee: 2028 }, filtres: { origine: 'metier' } })
    expect((await get('/roadmap/vues?selection=digital:souhaite')).json()).toMatchObject({ etat: 'non_arbitree', bandes: [{ source: { type: 'souhaite' } }] })
  })
  it('refus : filtres, année, sélection ou composition invalides, non authentifié', async () => {
    expect((await get('/roadmap/vues?maturite=inconnue')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?annee=1500')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?selection=a:b:c')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?composition=CMP-2026-99')).statusCode).toBe(404)
    expect((await serveur.inject({ method: 'GET', url: '/roadmap/vues' })).statusCode).toBe(401)
  })
})

describe('export pptx de la roadmap (L4-E09-F04)', () => {
  it('rend le fichier en base64 dans la réponse, avec son nom et son type ; tout rôle reconnu exporte', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    const r = await post('exporterRoadmap', {}, 'lecteur')
    expect(r.statusCode).toBe(200)
    const v = r.json() as { nom: string; type: string; contenuBase64: string }
    expect(v.nom).toMatch(/^roadmap-\d{4}-\d{2}-\d{2}\.pptx$/)
    expect(v.type).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation')
    expect(Buffer.from(v.contenuBase64, 'base64').toString()).toBe('roadmap-1')
    expect((await post('exporterRoadmap', { vues: ['dependances'], maturite: 'macro', selection: [{ portefeuille: 'digital', choix: 'souhaite' }] }, 'decideur')).statusCode).toBe(200)
  })
  it('refus : entrée inconnue, vue de capacité, vues vides, année invalide, composition inconnue ; non authentifié', async () => {
    expect((await post('exporterRoadmap', { inconnu: 1 })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { vues: ['capacitaire'] })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { vues: [] })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { annee: 1500 })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { composition: 'CMP-2026-99' })).statusCode).toBe(404)
    expect((await serveur.inject({ method: 'POST', url: '/commandes/exporterRoadmap', payload: {} })).statusCode).toBe(401)
  })
})
