import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalSynchronisationMemoire, StockageDocumentsMemoire, RenduFactice, SourceCycleDeVieMemoire,
  ZonePreparationMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { SourceCycleDeVieAucune } from '@cadre/adaptateur-cycle-de-vie'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Rattachement à endoflife.date (UX-E10-L7, F15) : routes, entrées strictes, sorties validées, refus du lecteur. Données fictives ; aucun appel réseau.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
const LISTE = ['apache-tomcat', 'nodejs', 'postgresql', 'redis']

const application = (source: SourceCycleDeVieMemoire | SourceCycleDeVieAucune, horloge = new HorlogeFixe()) => ({
  depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
  preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
  notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
  sourceCycleDeVie: source, journalSynchronisation: new JournalSynchronisationMemoire(), seuilsNotation: new ParametrageNotationMemoire(),
})

let serveur: FastifyInstance
let source: SourceCycleDeVieMemoire

beforeEach(async () => {
  source = new SourceCycleDeVieMemoire({}).produits(LISTE)
  serveur = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: application(source) })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('routes du rattachement (UX-E10-F15)', () => {
  it('créer : produit de la liste, « pas suivi », incohérence, inconnu refusé, valeur inconnue refusée', async () => {
    expect((await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })).json()).toMatchObject({ id: 'TEC-001', produitEndoflife: 'nodejs' })
    expect((await post('creerTechnologie', { titre: 'Interne', categorie: 'autre', suiviEndoflife: 'manuel' })).json()).toMatchObject({ id: 'TEC-002', suiviEndoflife: 'manuel', produitEndoflife: null })
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'autre', produitEndoflife: 'nodejs', suiviEndoflife: 'manuel' })).json()).toMatchObject({ erreur: { detail: 'suivi_incoherent' } })
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'autre', produitEndoflife: 'nodejsx' })).json()).toMatchObject({ erreur: { detail: 'produit_inconnu_endoflife' } })
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'autre', suiviEndoflife: 'auto' })).statusCode).toBe(400)
  })

  it('rattacherTechnologie : produit, « pas suivi », Annuler ; champs requis ; refus lecteur 403 ; corps strict', async () => {
    await post('creerTechnologie', { titre: 'Taurus', categorie: 'autre' })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'redis', suiviEndoflife: null })).json()).toMatchObject({ id: 'TEC-001', produitEndoflife: 'redis' })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: null, suiviEndoflife: 'manuel' })).json()).toMatchObject({ produitEndoflife: null, suiviEndoflife: 'manuel' })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: null, suiviEndoflife: null })).json()).toMatchObject({ produitEndoflife: null, suiviEndoflife: null })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'nodejsx', suiviEndoflife: null })).json()).toMatchObject({ erreur: { detail: 'produit_inconnu_endoflife' } })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'redis', suiviEndoflife: 'manuel' })).json()).toMatchObject({ erreur: { detail: 'suivi_incoherent' } })
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'redis' })).statusCode).toBe(400)
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: '../x', suiviEndoflife: null })).statusCode).toBe(400)
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'redis', suiviEndoflife: null, autre: 1 })).statusCode).toBe(400)
    expect((await post('rattacherTechnologie', { id: 'APP-001', produitEndoflife: null, suiviEndoflife: null })).statusCode).toBe(400)
    expect((await post('rattacherTechnologie', { id: 'TEC-001', produitEndoflife: 'redis', suiviEndoflife: null }, 'lecteur')).statusCode).toBe(403)
    expect((await post('rattacherTechnologie', { id: 'TEC-999', produitEndoflife: null, suiviEndoflife: 'manuel' })).statusCode).toBe(404)
  })

  it('GET /technologies/produits : proposition, résultats, « Vouliez-vous dire » ; tout rôle ; nom et q bornés à 80', async () => {
    const r = await get('/technologies/produits?nom=Node.js&q=nodejsx', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ liste: { etat: 'verifiee', raison: null, ancienne: false }, proposition: { produit: 'nodejs', verifie: true }, resultats: [], connu: false, retenu: null, vouliezVousDire: ['nodejs'] })
    expect((await get('/technologies/produits?nom=Apache%20Tomcat')).json()).toMatchObject({ resultats: ['apache-tomcat'] })
    expect((await get(`/technologies/produits?q=${'a'.repeat(80)}`)).statusCode).toBe(200)
    expect((await get(`/technologies/produits?q=${'a'.repeat(81)}`)).statusCode).toBe(400)
    expect((await get(`/technologies/produits?nom=${'a'.repeat(81)}`)).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/technologies/produits' })).statusCode).toBe(401)
  })

  it('GET /technologies/ecran?rattachement= : bloc, filtre, geste du lecteur ; mode libre sans appel', async () => {
    await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    await post('creerTechnologie', { titre: 'Apache Tomcat', categorie: 'socle_execution' })
    const e = (await get('/technologies/ecran')).json()
    expect(e.rattachement.compteurs).toEqual({ nonRattachees: 1, manuelles: 0, rattachees: 1 })
    expect(e.rattachement.lignes.map((l: { technologie: string }) => l.technologie)).toEqual(['TEC-002'])
    expect(e.gestes.rattacher).toEqual({ permis: true, raison: null })
    const f = (await get('/technologies/ecran?rattachement=rattachee', 'lecteur')).json()
    expect(f.rattachement.lignes).toHaveLength(2)
    expect(f.filtres.rattachement).toBe('rattachee')
    expect(f.gestes.rattacher).toEqual({ permis: false, raison: 'role' })
    expect((await get(`/technologies/ecran?rattachement=${'a'.repeat(21)}`)).statusCode).toBe(400)
    const aucune = new SourceCycleDeVieMemoire({}, false).produits(LISTE)
    const s = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: application(aucune) })
    await s.inject({ method: 'POST', url: '/commandes/creerTechnologie', headers: auth('arch'), payload: { titre: 'Taurus', categorie: 'autre' } })
    const libre = (await s.inject({ method: 'GET', url: '/technologies/ecran', headers: auth('arch') })).json()
    expect(libre.rattachement.liste).toEqual({ etat: 'libre', raison: 'desactivee', ancienne: false, lueLe: null, nombre: null })
    expect(aucune.listes).toBe(0)
    const filtre = (await get('/technologies/ecran?rattachement=non_rattachee')).json()
    expect(filtre.groupes.flatMap((g: { lignes: unknown[] }) => g.lignes)).toHaveLength(1)
    expect(filtre.groupes[0].lignes[0].rattachement).toBe('non_rattachee')
  })

  it('CADRE_ENDOFLIFE=inactif (adaptateur aucun) : recherche en mode libre, motif seul à la création', async () => {
    const s = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: application(new SourceCycleDeVieAucune()) })
    const r = await s.inject({ method: 'GET', url: '/technologies/produits?nom=Node.js&q=nodejs', headers: auth('lecteur') })
    expect(r.json()).toMatchObject({ liste: { etat: 'libre', raison: 'desactivee' }, proposition: { produit: 'nodejs', verifie: false }, resultats: [], connu: true })
    const c = await s.inject({ method: 'POST', url: '/commandes/creerTechnologie', headers: auth('arch'), payload: { titre: 'X', categorie: 'autre', produitEndoflife: 'nodejsx' } })
    expect(c.json()).toMatchObject({ produitEndoflife: 'nodejsx' })
  })
})
