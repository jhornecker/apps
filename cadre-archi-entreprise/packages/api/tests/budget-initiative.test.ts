import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { LecteurXlsx, FabriqueGabaritsXlsx, EcrivainXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (extensions: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] })
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: pf, ecrivainPortefeuilles: pf, extensions,
    },
  })
  const post = (usecase: string, corps: unknown) => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth('arch'), payload: corps as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { post, get }
}

describe('API GET /budget/initiatives/:id : extension active', () => {
  it('rend capex, opex annuel et coût sur 3 ans de l\'initiative, à tout rôle', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    await h.post('renseignerValeur', { id: 'INI-001', valeur: { cout: { build: 420_000, runAnnuel: 60_000, devise: 'EUR' } } })
    for (const qui of ['arch', 'lecteur']) {
      const r = await h.get('/budget/initiatives/INI-001', qui)
      expect(r.statusCode).toBe(200)
      expect(r.json()).toMatchObject({
        initiative: { id: 'INI-001', portefeuille: 'digital' }, devise: 'EUR', estime: false,
        capex: 420_000, opexAnnuel: 60_000, coutTroisAns: 600_000, lots: [],
      })
    }
  })
  it('404 pour une initiative inconnue, 400 pour un identifiant invalide', async () => {
    const h = await demarrer(['architecture', 'budget'])
    expect((await h.get('/budget/initiatives/INI-099')).statusCode).toBe(404)
    expect((await h.get('/budget/initiatives/pas-un-id')).statusCode).toBe(400)
  })
})

describe('API GET /budget/initiatives/:id : extension inactive, aucune trace', () => {
  it('refuse la lecture (422 extension_inactive) sans rien révéler', async () => {
    const h = await demarrer(['architecture'])
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    const r = await h.get('/budget/initiatives/INI-001')
    expect(r.statusCode).toBe(422)
    expect(r.json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
    expect(r.body).not.toContain('capex')
  })
  it('Capacité seule : la charge se lit, aucun montant n\'est rendu', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    await h.post('renseignerValeur', { id: 'INI-001', valeur: { cout: { build: 420_000, runAnnuel: 60_000, devise: 'EUR' } } })
    const r = await h.get('/budget/initiatives/INI-001')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ capex: null, opexAnnuel: null, coutTroisAns: null, estime: false, exercices: [], lots: [] })
    expect(r.body).not.toContain('420000')
  })
})
