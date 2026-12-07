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

describe('scénarios (L4-E08-F01)', () => {
  it('parcours : créer, placer, proposer l\'élection, soumettre, accepter, relire', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T3' })
    const cree = await post('creerScenario', { portefeuille: 'digital', titre: 'Scénario A', mode: 'souhaitees' })
    expect(cree.statusCode).toBe(200)
    expect(cree.json()).toMatchObject({ id: 'SCN-001', statut: 'brouillon', placements: [{ lot: 'INI-001', debut: '2027-T3', duree: 1 }] })
    expect((await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T4', duree: 2 })).statusCode).toBe(200)
    const vue = (await get('/scenarios/SCN-001', 'lecteur')).json()
    expect(vue).toMatchObject({ lignes: [{ lot: 'INI-001', titreInitiative: 'Portail', periode: { debut: '2027-T4', fin: '2028-T1' } }], bac: [], alertes: [], modifiable: false, election: null })
    const proposee = await post('proposerElection', { scenario: 'SCN-001' })
    expect(proposee.json()).toMatchObject({ id: 'DEC-001', typeDecision: 'planification', statut: 'brouillon', liens: [{ type: 'elit', cible: 'SCN-001' }] })
    expect((await get('/scenarios/SCN-001')).json()).toMatchObject({ election: { decision: 'DEC-001', statut: 'brouillon' } })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    expect((await post('deciderAdr', { id: 'DEC-001', issue: 'accepte', motif: 'Retenu' }, 'decideur')).statusCode).toBe(200)
    const liste = await get('/scenarios?portefeuille=digital&statut=elu')
    expect(liste.json()).toEqual([{ id: 'SCN-001', titre: 'Scénario A', statut: 'elu', portefeuille: 'digital', placements: 1, eluPar: 'DEC-001', alertes: 0 }])
    expect((await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T1', duree: 1 })).statusCode).toBe(409)
  })

  it('refuse les entrées invalides (400), les rôles (403), l\'absent (404) et l\'anonyme (401)', async () => {
    expect((await post('creerScenario', { portefeuille: '../x', titre: 'x' })).statusCode).toBe(400)
    expect((await post('creerScenario', { portefeuille: 'digital', titre: 'x', inconnu: 1 })).statusCode).toBe(400)
    expect((await post('creerScenario', { portefeuille: 'digital', titre: 'x' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('creerScenario', { portefeuille: 'digital', titre: 'x' }, 'porteur')).statusCode).toBe(200)
    expect((await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T9', duree: 1 })).statusCode).toBe(400)
    expect((await post('proposerElection', { scenario: 'SCN-001' }, 'porteur')).statusCode).toBe(403)
    expect((await get('/scenarios/SCN-099')).statusCode).toBe(404)
    expect((await get('/scenarios/..%2Fx')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/scenarios' })).statusCode).toBe(401)
    expect((await post('changerStatutScenario', { id: 'SCN-001', vers: 'elu' })).statusCode).toBe(400)
  })
})

describe('roadmap composée (L4-E08-F02)', () => {
  it('état par défaut, simulation par la requête, enregistrement, relecture par ID', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T3' })
    const defaut = await get('/roadmap', 'lecteur')
    expect(defaut.statusCode).toBe(200)
    expect(defaut.json()).toMatchObject({ etat: 'officielle', portefeuilles: [{ portefeuille: 'digital', source: { type: 'initiatives' }, placements: [{ lot: 'INI-001', debut: '2027-T3' }] }], composition: null })
    await post('creerScenario', { portefeuille: 'digital', titre: 'A', mode: 'souhaitees' })
    const simulee = await get('/roadmap?selection=digital:SCN-001')
    expect(simulee.json()).toMatchObject({ etat: 'simulee', raisons: { simules: ['digital'] } })
    const cmp = await post('enregistrerComposition', { titre: 'Comité', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] })
    expect(cmp.json()).toEqual({ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a.durand', date: '2026-11-29', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] })
    expect((await get('/roadmap?composition=CMP-2026-01', 'lecteur')).json()).toMatchObject({ etat: 'simulee', composition: { id: 'CMP-2026-01', titre: 'Comité' } })
    expect((await get('/compositions')).json()).toEqual([{ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a.durand', date: '2026-11-29' }])
  })
  it('refuse sélection invalide (400), composition absente (404), rôle (403) et anonyme (401)', async () => {
    expect((await get('/roadmap?selection=digital')).statusCode).toBe(400)
    expect((await get('/roadmap?selection=../x:souhaite')).statusCode).toBe(400)
    expect((await get('/roadmap?selection=a:b:c')).statusCode).toBe(400)
    expect((await get('/roadmap?composition=CMP-2026-09')).statusCode).toBe(404)
    expect((await get('/roadmap?selection=digital:souhaite&composition=CMP-2026-01')).statusCode).toBe(400)
    expect((await post('enregistrerComposition', { titre: 'x', selection: [] }, 'lecteur')).statusCode).toBe(403)
    expect((await post('enregistrerComposition', { titre: 'x', selection: [], etat: 'officielle' })).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/roadmap' })).statusCode).toBe(401)
  })
})

describe('clichés (L4-E08-F03)', () => {
  it('figer avec un motif, relire, comparer ; jamais de modification ; création architecte seulement', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T3' })
    await post('creerScenario', { portefeuille: 'digital', titre: 'A', mode: 'souhaitees' })
    const cree = await post('creerCliche', { motif: 'Comité DSI de décembre' })
    expect(cree.statusCode).toBe(200)
    expect(cree.json()).toMatchObject({ id: 'CLI-2026-01', motif: 'Comité DSI de décembre', etat: 'officielle', portefeuilles: [{ portefeuille: 'digital', source: 'initiatives' }] })
    expect((await get('/cliches', 'lecteur')).json()).toMatchObject([{ id: 'CLI-2026-01', date: '2026-11-29', auteur: 'a.durand', motif: 'Comité DSI de décembre', etat: 'officielle', nature: 'manuel', officiel: false, exercice: null, acte: null }])
    expect((await get('/cliches/CLI-2026-01', 'lecteur')).json()).toMatchObject({ id: 'CLI-2026-01', verdicts: [] })
    await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2028-T3', duree: 1 })
    const cmp = await get('/cliches/CLI-2026-01/comparaison?selection=digital:SCN-001', 'lecteur')
    expect(cmp.statusCode).toBe(200)
    expect(cmp.json()).toMatchObject({ comparaison: { glisses: [{ lot: 'INI-001', ecartDebut: 4 }], apparus: [], disparus: [], etat: { avant: 'officielle', apres: 'simulee' } } })
    // Aucune route de modification ni de suppression.
    expect((await serveur.inject({ method: 'PUT', url: '/cliches/CLI-2026-01', headers: auth('arch'), payload: {} })).statusCode).toBe(404)
    expect((await serveur.inject({ method: 'DELETE', url: '/cliches/CLI-2026-01', headers: auth('arch') })).statusCode).toBe(404)
  })
  it('refuse : motif vide (400), rôle (403), ID invalide (400), absent (404), anonyme (401)', async () => {
    expect((await post('creerCliche', { motif: '' })).statusCode).toBe(400)
    expect((await post('creerCliche', { motif: 'x', etat: 'officielle' })).statusCode).toBe(400)
    expect((await post('creerCliche', { motif: 'x' }, 'porteur')).statusCode).toBe(403)
    expect((await get('/cliches/..%2Fx')).statusCode).toBe(400)
    expect((await get('/cliches/CLI-2026-09')).statusCode).toBe(404)
    expect((await get('/cliches/CLI-2026-09/comparaison')).statusCode).toBe(404)
    expect((await serveur.inject({ method: 'GET', url: '/cliches' })).statusCode).toBe(401)
  })
})
