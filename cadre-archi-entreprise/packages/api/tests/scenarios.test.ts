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
