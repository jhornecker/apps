import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, DepotPairesRapprochementMemoire, DepotReactionsIdeesMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// UX-E24 : routes du rapprochement (idées et initiatives). Données fictives.
const UTILISATEURS: Record<string, Utilisateur> = {
  architecte: { id: 'a.durand', roles: ['architecte'] },
  gouvernance: { id: 'c.bernard', roles: ['decideur'] },
  porteur: { id: 'm.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
  sansRole: { id: 'c.lefevre', roles: [] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const initiative = (id: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', titre: `Initiative ${id}`, ...surcharge })

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of [initiative('INI-001'), initiative('INI-002'), initiative('INI-003')]) { await depot.ecrire(o, 'x'); await index.indexer(o) }
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), reactions: new DepotReactionsIdeesMemoire(),
      pairesRapprochement: new DepotPairesRapprochementMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(),
      courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
})

const post = (usecase: string, corps: object, qui: keyof typeof UTILISATEURS = 'architecte') => serveur.inject({ ...enRequete(usecase, corps), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'architecte') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
const deposer = async (titre: string): Promise<string> => {
  const r = await post('deposerIdee', { titre }, 'sansRole')
  expect(r.statusCode, r.body).toBe(200)
  return (r.json() as { id: string }).id
}

describe('chemins des commandes du rapprochement', () => {
  it('suivent le tableau du LLD', () => {
    expect(enRequete('separerIdees', { a: 'IDE-001', b: 'IDE-002' })).toMatchObject({ method: 'POST', url: '/ideas/IDE-001/similar/IDE-002/mark-distinct' })
    expect(enRequete('lierIdees', { a: 'IDE-001', b: 'IDE-002' })).toMatchObject({ url: '/ideas/IDE-001/similar/IDE-002/link' })
    expect(enRequete('fusionnerIdees', { gardee: 'IDE-001', absorbee: 'IDE-002' })).toMatchObject({ url: '/ideas/IDE-001/merge', payload: { absorbee: 'IDE-002' } })
    expect(enRequete('annulerFusionIdee', { id: 'IDE-002' })).toMatchObject({ url: '/ideas/IDE-002/unmerge' })
    expect(enRequete('separerInitiatives', { a: 'INI-001', b: 'INI-002' })).toMatchObject({ url: '/initiatives/INI-001/similar/INI-002/mark-distinct' })
    expect(enRequete('lierInitiatives', { a: 'INI-001', b: 'INI-002' })).toMatchObject({ url: '/initiatives/INI-001/similar/INI-002/link' })
    expect(enRequete('fusionnerInitiatives', { gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' })).toMatchObject({ url: '/initiatives/INI-001/merge' })
    expect(enRequete('annulerFusionInitiative', { id: 'INI-002' })).toMatchObject({ url: '/initiatives/INI-002/unmerge' })
  })
})

describe('idées', () => {
  it('l’ordre des routes : /ideas/similar n’est pas pris pour /ideas/:id', async () => {
    const a = await deposer('Prévenir les ruptures de stock')
    await deposer('Alerter sur les ruptures de stock magasin')
    const r = await get('/ideas/similar?titre=Ruptures%20de%20stock&enjeux=ENJ-02,ENJ-03', 'sansRole')
    expect(r.statusCode, r.body).toBe(200)
    expect((r.json() as { proches: unknown[] }).proches).toHaveLength(2)
    expect((await get(`/ideas/${a}`, 'sansRole')).statusCode).toBe(200)
    expect((await get('/ideas/similar', 'sansRole')).statusCode).toBe(400)
    expect((await get('/ideas/similar?titre=x&enjeux=../x', 'sansRole')).statusCode).toBe(400)
  })

  it('rapprochementIdee puis décisions : droits, 409 paire déjà décidée, fusion et annulation', async () => {
    const a = await deposer('Prévenir les ruptures de stock')
    const b = await deposer('Alerter sur les ruptures de stock magasin')
    const fiche = await get(`/ideas/${a}/similar`, 'sansRole')
    expect(fiche.statusCode, fiche.body).toBe(200)
    expect(fiche.json()).toMatchObject({ proches: [{ id: b, proximite: 'tres' }], gestes: { decider: false, fusionner: false } })
    expect((await post('separerIdees', { a, b }, 'lecteur')).statusCode).toBe(403)
    expect((await post('fusionnerIdees', { gardee: a, absorbee: b }, 'porteur')).statusCode).toBe(403)
    expect((await post('lierIdees', { a, b: 'IDE-999' })).statusCode).toBe(404)
    const lie = await post('lierIdees', { a, b }, 'gouvernance')
    expect(lie.statusCode, lie.body).toBe(200)
    expect(lie.json()).toEqual({ cle: `${a}|${b}`, decision: 'liees' })
    const deja = await post('separerIdees', { a: b, b: a })
    expect(deja.statusCode).toBe(409)
    expect(deja.json()).toMatchObject({ erreur: { code: 'paire_deja_decidee' } })
    const c = await deposer('Ruptures de stock en entrepôt')
    const f = await post('fusionnerIdees', { gardee: a, absorbee: c })
    expect(f.statusCode, f.body).toBe(200)
    expect(f.json()).toMatchObject({ gardee: a, absorbee: c, enjeuxIgnores: [] })
    expect((await post('annulerFusionIdee', { id: c })).statusCode).toBe(200)
    expect((await get(`/ideas/${c}`, 'sansRole')).json()).toMatchObject({ idee: { statut: 'a_l_etude', fusion: null }, gestes: { annulerFusion: { permis: false } } })
  })
})

describe('initiatives', () => {
  it('/initiatives/duplicates est servie (pas prise pour /initiatives/:id) et réservée à l’architecte et à la gouvernance', async () => {
    const r = await get('/initiatives/duplicates')
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toEqual({ couples: [], libelles: {} })
    expect((await get('/initiatives/duplicates', 'gouvernance')).statusCode).toBe(200)
    for (const qui of ['porteur', 'lecteur', 'sansRole'] as const) expect((await get('/initiatives/duplicates', qui)).statusCode, qui).toBe(403)
  })

  it('décisions : droits, 409, lien voisinage, fusion et annulation', async () => {
    for (const qui of ['porteur', 'lecteur'] as const) {
      expect((await post('separerInitiatives', { a: 'INI-001', b: 'INI-002' }, qui)).statusCode, qui).toBe(403)
      expect((await post('fusionnerInitiatives', { gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' }, qui)).statusCode, qui).toBe(403)
    }
    expect((await post('separerInitiatives', { a: 'INI-001', b: 'INI-001' })).statusCode).toBe(400)
    expect((await post('fusionnerInitiatives', { gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'somme', datesDe: 'gardee' })).statusCode).toBe(400)
    const lie = await post('lierInitiatives', { a: 'INI-002', b: 'INI-001' }, 'gouvernance')
    expect(lie.statusCode, lie.body).toBe(200)
    expect(lie.json()).toMatchObject({ cle: 'INI-001|INI-002', decision: 'liees', lien: { type: 'adherence', cible: 'INI-002', qualification: 'voisinage' } })
    expect((await post('separerInitiatives', { a: 'INI-001', b: 'INI-002' })).statusCode).toBe(409)
    const f = await post('fusionnerInitiatives', { gardee: 'INI-001', absorbee: 'INI-003', budgetDe: 'gardee', datesDe: 'absorbee' })
    expect(f.statusCode, f.body).toBe(200)
    expect(f.json()).toMatchObject({ gardee: 'INI-001', absorbee: 'INI-003', lotsNonRepris: [], dependancesVersAbsorbee: [] })
    expect((await post('fusionnerInitiatives', { gardee: 'INI-001', absorbee: 'INI-003', budgetDe: 'gardee', datesDe: 'gardee' })).statusCode).toBe(400)
    expect((await post('annulerFusionInitiative', { id: 'INI-003' }, 'porteur')).statusCode).toBe(403)
    const u = await post('annulerFusionInitiative', { id: 'INI-003' })
    expect(u.statusCode, u.body).toBe(200)
    expect(u.json()).toEqual({ gardee: 'INI-001', absorbee: 'INI-003' })
  })
})
