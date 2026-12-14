import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Revues d'engagement (UX-E21-R4) : les routes en anglais, les droits, la validation des entrées et la lecture servie par le serveur.

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  autre: { id: 'p.autre', roles: ['porteur'] },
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

type Qui = keyof typeof UTILISATEURS
const post = (url: string, corps: unknown, qui: Qui = 'arch') => serveur.inject({ method: 'POST', url, headers: auth(qui), payload: corps as object })
const patch = (url: string, corps: unknown, qui: Qui = 'arch') => serveur.inject({ method: 'PATCH', url, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: Qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

/** Une initiative portée par `p.martin`, une séance de comité d'investissement. */
const preparer = async () => {
  await post('/commandes/creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', porteur: 'p.martin' })
  const s = await post('/commandes/planifierRevue', { typeInstance: 'comite_investissement', date: '2027-01-26', dureeMin: 60 })
  expect(s.statusCode).toBe(200)
  return s.json().id as string
}

describe('revues d\'engagement : routes', () => {
  it('parcours : demander, proposer, options, document, lire, rendre ; la revue est franchie et lue à tout rôle', async () => {
    const seance = await preparer()
    const cree = await post('/initiatives/INI-001/reviews', { type: 'a', seance })
    expect(cree.statusCode).toBe(200)
    expect(cree.json()).toMatchObject({ revue: { id: 'INI-001-E1', type: 'a', seance }, regularisation: false })

    expect((await patch('/initiatives/INI-001/reviews/INI-001-E1', { precision: 'Phase 1' })).json().revue.precision).toBe('Phase 1')
    expect((await patch('/initiatives/INI-001/reviews/INI-001-E1/expectations/cadrage', { statut: 'fourni' })).statusCode).toBe(400) // « cadrage » n'est pas un attendu de la porte A

    const lue = await get('/initiatives/INI-001/reviews', 'lecteur')
    expect(lue.statusCode).toBe(200)
    expect(lue.json()).toMatchObject({
      initiative: 'INI-001', situation: { code: 'idee', revueEnCours: 'INI-001-E1' }, prochaineAction: { code: 'proposer_decision', revue: 'INI-001-E1' },
      revues: [{ id: 'INI-001-E1', etat: 'prevue', gestes: { modifier: { permis: false, raison: 'role' } } }],
    })

    const propose = await post('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'go' })
    expect(propose.json()).toMatchObject({ id: 'DEC-001', typeDecision: 'porte', statut: 'brouillon', options: [{ id: 'O1' }], liens: [{ type: 'franchit', revue: 'INI-001-E1', issue: 'go' }, { type: 'inscrit_a' }] })
    const options = await patch('/decisions/committee/DEC-001/options', { options: [{ id: 'O1', titre: 'Demande du projet' }] })
    expect(options.statusCode).toBe(200)
    const doc = await patch('/decisions/committee/DEC-001/document', { document: { nature: 'lien', url: 'https://documents.exemple.fr/revue/note.pdf', libelle: 'Note' } })
    expect(doc.json().document).toMatchObject({ nature: 'lien', libelle: 'Note' })
    expect((await post('/decisions/DEC-001/soumettre', {})).statusCode).toBe(200)

    const revue = await get('/decisions/committee/DEC-001/review', 'decideur')
    expect(revue.statusCode).toBe(200)
    expect(revue.json()).toMatchObject({
      decision: { id: 'DEC-001', statut: 'soumise' }, revue: { id: 'INI-001-E1' }, document: { format: 'PDF' }, prerempli: { optionRetenue: 'O1', choix: 'valide' }, gestes: { rendre: { permis: true } },
    })

    // L'ancien chemin de décision ne tranche plus une décision de revue ; le chemin dédié, réservé au décideur, la rend.
    expect((await post('/decisions/DEC-001/decider', { issue: 'accepte', motif: 'Séance' }, 'decideur')).json()).toMatchObject({ erreur: { code: 'validation', detail: 'utiliser_rendre_decision' } })
    expect((await post('/decisions/committee/DEC-001/render', { optionRetenue: 'O1', choix: 'valide' }, 'arch')).statusCode).toBe(403)
    const rendue = await post('/decisions/committee/DEC-001/render', { optionRetenue: 'O1', choix: 'valide' }, 'decideur')
    expect(rendue.statusCode).toBe(200)
    expect(rendue.json()).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1', validePar: 'd.dsi' })
    expect((await get('/initiatives/INI-001/reviews', 'lecteur')).json()).toMatchObject({ situation: { code: 'avant_projet', derniereRevue: { id: 'INI-001-E1', issue: 'go' } }, prochaineAction: null })
  })

  it('droits : le porteur de l\'initiative demande une revue, un autre porteur et le lecteur sont refusés', async () => {
    await preparer()
    expect((await post('/initiatives/INI-001/reviews', { type: 'a' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('/initiatives/INI-001/reviews', { type: 'a' }, 'autre')).statusCode).toBe(403)
    expect((await post('/initiatives/INI-001/reviews', { type: 'a' }, 'porteur')).statusCode).toBe(200)
    expect((await post('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', {}, 'porteur')).statusCode).toBe(403)
    expect((await post('/initiatives/INI-001/reviews/INI-001-E1/expectations/archi_simple/force', { motif: 'x' }, 'porteur')).statusCode).toBe(403)
    expect((await post('/initiatives/INI-001/reviews/INI-001-E1/withdraw', { motif: 'Erreur' }, 'autre')).statusCode).toBe(403)
    expect((await post('/initiatives/INI-001/reviews/INI-001-E1/withdraw', { motif: 'Erreur' }, 'porteur')).statusCode).toBe(200)
    expect((await get('/initiatives/INI-001/reviews', 'lecteur')).json().revues).toEqual([])
  })

  it('refuse une entrée hors schéma (400), un identifiant mal formé (400) et un utilisateur inconnu (401)', async () => {
    await preparer()
    expect((await post('/initiatives/INI-001/reviews', { type: 'z' })).statusCode).toBe(400)
    expect((await post('/initiatives/INI-001/reviews', { type: 'a', inconnu: 1 })).statusCode).toBe(400)
    expect((await post('/initiatives/INI-001/reviews', { type: 'a', seance: '../../etc/passwd' })).statusCode).toBe(400)
    expect((await get('/initiatives/..%2F..%2Fx/reviews')).statusCode).toBe(400)
    expect((await get('/decisions/committee/pas-un-id/review')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/initiatives/INI-001/reviews', headers: { authorization: 'Bearer inconnu' } })).statusCode).toBe(401)
    expect((await get('/initiatives/INI-099/reviews')).statusCode).toBe(404)
  })

  it('une route d\'une autre initiative que celle de la revue est refusée ; l\'ancien chemin /commandes/<nom> reste servi, déprécié', async () => {
    await preparer()
    await post('/commandes/creerInitiative', { titre: 'ERP', categorie: 'evolution' })
    await post('/initiatives/INI-001/reviews', { type: 'a' })
    expect((await patch('/initiatives/INI-002/reviews/INI-001-E1', { precision: 'x' })).statusCode).toBe(400)
    const alias = await post('/commandes/modifierRevue', { id: 'INI-001', revue: 'INI-001-E1', precision: 'Alias' })
    expect(alias.statusCode).toBe(200)
    expect(alias.headers['deprecation']).toBe('true')
    expect(alias.headers['link']).toContain('/initiatives/{id}/reviews/{revue}')
  })
})
