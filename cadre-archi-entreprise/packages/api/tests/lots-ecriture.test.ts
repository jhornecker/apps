import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, depotLotsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainCsv, EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Lots d'écriture (UX-E14) : préparer, valider par la page, appliquer, bout en bout sur le vrai serveur.
const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, porteur: { id: 'p.martin', roles: ['porteur'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      ecrivain: new EcrivainXlsx(), ecrivainCsv: new EcrivainCsv(), lots: depotLotsMemoire(),
    },
  })
})

const post = (url: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(url, corps), headers: auth(qui) })
const commande = (usecase: string, corps: unknown, qui = 'arch') => post(`/commandes/${usecase}`, corps, qui)
const get = (url: string, qui = 'lecteur') => serveur.inject({ method: 'GET', url, headers: auth(qui) })


describe('lots d\'écriture (API)', () => {
  it('prépare, valide (page_cadre) et applique : l\'application existe, tracée au canal mcp ; chacun ne voit que ses lots', async () => {
    const p = await commande('creerLot', { operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: { titre: 'Facturation', nature: 'progiciel', hebergement: 'saas', criticite: 'haute' } }] })
    expect(p.statusCode).toBe(200)
    const id = p.json().id as string
    expect(p.json().simulation[0].statut).toBe('ok')
    expect((await get('/lots-ecriture/' + id, 'porteur')).statusCode).toBe(404)
    expect((await commande('appliquerLot', { id })).statusCode).toBe(400)
    expect((await commande('validerLot', { id, vu: { modifieLe: p.json().modifieLe, operations: 1 } })).json().moyenValidation).toBe('page_cadre')
    const fini = await commande('appliquerLot', { id })
    expect(fini.json()).toMatchObject({ statut: 'applique', resultats: [{ statut: 'applique', id: 'APP-001' }] })
    expect((await get('/lots-ecriture', 'arch')).json()).toHaveLength(1)
    expect((await get('/objets/APP-001', 'arch')).statusCode).toBe(200)
  })

  it('refuse une opération inconnue (400) et un lecteur (403)', async () => {
    expect((await commande('creerLot', { operations: [{ op: 'supprimer' }] })).statusCode).toBe(400)
    expect((await commande('creerLot', { operations: [{ op: 'creer', cle: 'a', type: 'application', champs: {} }] }, 'lecteur')).statusCode).toBe(403)
  })
})
