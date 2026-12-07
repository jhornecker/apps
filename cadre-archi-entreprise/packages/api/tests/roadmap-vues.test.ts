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


describe('Roadmap en lecture seule (UX-E12-F03)', () => {
  const jeu = async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('creerInitiative', { titre: 'ERP', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' })
    await post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T3' })
  }
  it('lit les bandes par priorité, la liste « À dater » et la fenêtre ; sans Budget, aucune clé de Budget', async () => {
    await jeu()
    const r = await get('/roadmap/vues', 'lecteur')
    expect(r.statusCode).toBe(200)
    const v = r.json()
    expect(v).toMatchObject({ fenetre: { annee: 2027 }, budget: null, capacitaire: { etp: null, equipes: [] } })
    expect(v.fenetre.trimestres).toHaveLength(8)
    expect(v.bandes.map((b: { genre: string; code: string; lignes: { initiative: string; situation: unknown }[] }) => [b.genre, b.code, b.lignes.map((l) => [l.initiative, l.situation])])).toEqual([['priorite', 'p3', [['INI-001', null]]]])
    expect(v.aDater).toMatchObject([{ initiative: 'INI-002', dateSouhaitee: '2027-T1', situation: null }])
    expect(JSON.stringify(v)).not.toMatch(/retenue|projetee|squad/)
  })
  it('l\'année passe par la requête', async () => {
    await jeu()
    expect((await get('/roadmap/vues?annee=2028')).json()).toMatchObject({ fenetre: { annee: 2028 } })
  })
  it('refus : exercice ou année invalides, ancien paramètre, exercice inconnu (extension Budget inactive : ignoré), non authentifié', async () => {
    expect((await get('/roadmap/vues?annee=1500')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?exercice=2027')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?nonRetenues=oui')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?selection=digital:souhaite')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?composition=CMP-2026-99')).statusCode).toBe(400)
    expect((await get('/roadmap/vues?exercice=EXE-2030&nonRetenues=1')).statusCode).toBe(200)
    expect((await serveur.inject({ method: 'GET', url: '/roadmap/vues' })).statusCode).toBe(401)
  })
})

describe('export pptx de la Roadmap (vision simple)', () => {
  it('rend le fichier en base64 dans la réponse, avec son nom et son type ; tout rôle reconnu exporte', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    const r = await post('exporterRoadmap', {}, 'lecteur')
    expect(r.statusCode).toBe(200)
    const v = r.json() as { nom: string; type: string; contenuBase64: string }
    expect(v.nom).toMatch(/^roadmap-\d{4}-\d{2}-\d{2}\.pptx$/)
    expect(v.type).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation')
    expect(Buffer.from(v.contenuBase64, 'base64').toString()).toBe('roadmap-1')
    expect((await post('exporterRoadmap', { annee: 2028, nonRetenues: true }, 'decideur')).statusCode).toBe(200)
  })
  it('refus : entrée inconnue, anciens champs (vues, selection, filtres), année invalide ; non authentifié ; le jeton anti-CSRF du BFF reste exigé en amont', async () => {
    expect((await post('exporterRoadmap', { inconnu: 1 })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { vues: ['simplifiee'] })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { selection: [] })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { maturite: 'macro' })).statusCode).toBe(400)
    expect((await post('exporterRoadmap', { annee: 1500 })).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'POST', url: '/commandes/exporterRoadmap', payload: {} })).statusCode).toBe(401)
  })
})
