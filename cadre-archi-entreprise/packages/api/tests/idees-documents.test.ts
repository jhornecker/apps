import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// TECH-E02-F06 : lecture HTTP des documents d'une idée (ouverte aux personnes sans rôle, UX-E17).
const UTILISATEURS: Record<string, Utilisateur> = {
  sansRole: { id: 'c.lefevre', roles: [] },
  autre: { id: 'b.morel', roles: [] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(),
      courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
})

const post = (usecase: string, corps: object, qui: keyof typeof UTILISATEURS = 'sansRole') =>
  serveur.inject({ ...enRequete(usecase, corps), headers: auth(qui) })

const ideeAvecDocument = async (): Promise<{ id: string; chemin: string }> => {
  const depot = await post('deposerIdee', { titre: 'Bornes de retrait en magasin' })
  expect(depot.statusCode, depot.body).toBe(200)
  const id = (depot.json() as { id: string }).id
  const contenu = Buffer.from('%PDF-1.4\n%fictif\n').toString('base64')
  const joint = await post('joindreDocumentIdee', { id, nom: 'note <cadrage>.pdf', contenuBase64: contenu })
  expect(joint.statusCode, joint.body).toBe(200)
  return { id, chemin: (joint.json() as { chemin: string }).chemin }
}

describe('GET /idees/:id/documents', () => {
  it('sert le document à une personne sans rôle, en téléchargement, nom assaini, sans interprétation par le navigateur', async () => {
    const { id, chemin } = await ideeAvecDocument()
    for (const qui of ['sansRole', 'autre'] as const) {
      const r = await serveur.inject({ method: 'GET', url: `/idees/${id}/documents?chemin=${encodeURIComponent(chemin)}`, headers: auth(qui) })
      expect(r.statusCode, qui).toBe(200)
      expect(r.headers['content-disposition']).toMatch(/^attachment; filename="note _cadrage_\.pdf"$/)
      expect(r.headers['x-content-type-options']).toBe('nosniff')
      expect(r.body).toContain('%PDF-1.4')
    }
  })

  it('refuse sans jeton (401), avec un chemin invalide (400) ou un identifiant mal formé (403, hors idéation), et sur une idée inconnue (404)', async () => {
    const { id, chemin } = await ideeAvecDocument()
    expect((await serveur.inject({ method: 'GET', url: `/idees/${id}/documents?chemin=${encodeURIComponent(chemin)}` })).statusCode).toBe(401)
    // Un identifiant mal formé n'est pas une route de l'idéation : le filtre « aucun rôle » refuse avant la route (403).
    expect((await serveur.inject({ method: 'GET', url: `/idees/pas-un-id/documents?chemin=x`, headers: auth('sansRole') })).statusCode).toBe(403)
    expect((await serveur.inject({ method: 'GET', url: `/idees/${id}/documents`, headers: auth('sansRole') })).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: `/idees/${id}/documents?chemin=${'a'.repeat(600)}`, headers: auth('sansRole') })).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: `/idees/IDE-999/documents?chemin=${encodeURIComponent(chemin)}`, headers: auth('sansRole') })).statusCode).toBe(404)
  })
})

describe('gestes sur une idée par leur chemin par ressource (UX-E18-F11), personne sans rôle', () => {
  it('soutenir, passer et commenter sont ouverts ; supprimer, écarter, incorporer restent refusés avant le use case', async () => {
    const depot = await post('deposerIdee', { titre: 'Bornes de retrait en magasin' })
    const id = (depot.json() as { id: string }).id
    const geste = (g: string, corps: object = {}) => serveur.inject({ method: 'POST', url: `/ideas/${id}/${g}`, headers: auth('autre'), payload: corps })
    // Les réactions ne sont pas branchées dans ce serveur de test : le geste passe le filtre des rôles et c'est le use case qui répond.
    for (const [g, corps] of [['support', {}], ['pass', {}], ['comment', { texte: 'Bonne idée' }]] as const) {
      const r = await geste(g, corps)
      expect(r.statusCode, `${g} ${r.body}`).toBeLessThan(500)
      expect(r.body, g).not.toContain('aucun_role')
    }
    for (const g of ['dismiss', 'incorporate', 'restore']) {
      const r = await geste(g, { motif: 'x' })
      expect(r.statusCode, g).toBe(403)
      expect(r.json(), g).toEqual({ erreur: 'aucun_role' })
    }
    const suppr = await serveur.inject({ method: 'DELETE', url: `/ideas/${id}`, headers: auth('sansRole') })
    expect(suppr.statusCode).toBe(403)
    expect(suppr.json()).toEqual({ erreur: 'aucun_role' })
  })
})
