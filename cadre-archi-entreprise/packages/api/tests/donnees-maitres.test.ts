import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, DepotObjetsMemoire, HorlogeFixe, JournalIaMemoire, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, JournalEnvoisMemoire, NotificationMemoire,
  ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Données maîtres (UX-E23, M3) : une route par use case, entrées strictes, sorties validées, droits et extension appliqués par les use cases. Données fictives.
const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] }, porteur: { id: 'p.martin', roles: ['porteur'] }, sansrole: { id: 'x.sansrole', roles: [] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const APPLICATION = Objet.parse({ ...communs, id: 'APP-001', type: 'application', statut: 'actuelle', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute', titre: 'Gestion des contrats' })

const application = (extensions?: readonly Extension[], assistant?: AssistantFactice) => {
  const horloge = new HorlogeFixe()
  return {
    depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
    preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
    notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    ...(extensions === undefined ? {} : { extensions }),
    ...(assistant === undefined ? {} : { assistant, traces: new JournalIaMemoire() }),
  }
}

let serveur: FastifyInstance
const demarrer = async (extensions?: readonly Extension[], assistant?: AssistantFactice) => {
  const app = application(extensions, assistant)
  await app.depot.ecrire(APPLICATION, 'x')
  await app.index.indexer(APPLICATION)
  serveur = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: app })
}
beforeEach(async () => { await demarrer() })

const cmd = (usecase: string, corps: object, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ ...enRequete(usecase, corps), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

const boite = (cle: string, type: string, extra: object = {}) => ({ cle, nom: cle.toUpperCase(), type, description: '', application: null, technologies: '', x: null, y: null, ...extra })
const flux = (de: string, vers: string, libelle = 'Lit') => ({ de, vers, libelle, technologie: '', mode: null })
const contenu = { elements: [boite('donnee', 'systeme', { nom: 'Client' }), boite('crm', 'application', { nom: 'CRM', application: 'APP-001' })], relations: [flux('crm', 'donnee', 'Crée')] }

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]).toString('base64')

describe('routes des données maîtres', () => {
  it('chemins en anglais : créer, lire, enregistrer, relire, modifier, retirer, restaurer', async () => {
    const c = await serveur.inject({ method: 'POST', url: '/master-data', headers: auth('arch'), payload: { titre: 'Client', domaine: 'Distribution', resume: 'Identité' } })
    expect(c.statusCode).toBe(200)
    expect(c.json()).toEqual({ id: 'DM-01' })
    const e = await serveur.inject({ method: 'PATCH', url: '/master-data/DM-01/circulation', headers: auth('arch'), payload: { face: 'actuel', revision: 0, contenu, maitres: ['crm'] } })
    expect(e.json()).toEqual({ revision: 1 })
    const fiche = (await get('/master-data/DM-01')).json()
    expect(fiche).toMatchObject({ id: 'DM-01', etat: 'unique', comptes: { cree: 1, modifie: 0, lit: 0 }, applications: 1, maitres: [{ application: 'APP-001', titre: 'Gestion des contrats' }] })
    expect(fiche.circulation).toMatchObject({ revision: 1, maitres: ['crm'], roles: ['cree'] })
    expect(fiche.gestes.retirer).toEqual({ permis: true, raison: null })
    expect((await serveur.inject({ method: 'PATCH', url: '/master-data/DM-01', headers: auth('arch'), payload: { titre: 'Client final' } })).json()).toEqual({ id: 'DM-01' })
    expect((await serveur.inject({ method: 'POST', url: '/master-data/DM-01/retire', headers: auth('arch'), payload: {} })).json()).toEqual({ id: 'DM-01' })
    expect((await get('/master-data')).json()).toMatchObject({ lignes: [], total: 0 })
    expect((await get('/master-data?statut=retiree')).json().lignes).toHaveLength(1)
    expect((await serveur.inject({ method: 'POST', url: '/master-data/DM-01/restore', headers: auth('arch'), payload: {} })).json()).toEqual({ id: 'DM-01' })
    expect((await get('/master-data?q=FINAL')).json()).toMatchObject({ total: 1, max: 10, domaines: ['Distribution'], gestes: { creer: { permis: true } } })
  })

  it('structure : enregistrement, fiche avec « référencée par », 409, entrée stricte, lecteur refusé', async () => {
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    await cmd('creerDonneeMaitre', { titre: 'Commande', domaine: 'D' })
    const corps = { id: 'DM-01', revision: 0, attributs: ['Identifiant (clé)'], valueObjects: [{ cle: 'adresse', nom: 'Adresse', cardinalite: 'un_n', attributs: ['Rue'] }], references: ['DM-02'] }
    const ok = await cmd('enregistrerStructure', corps)
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toEqual({ revision: 1 })
    expect((await get('/master-data/DM-01')).json().structure).toMatchObject({ revision: 1, references: [{ id: 'DM-02', titre: 'Commande', statut: 'active' }] })
    expect((await get('/master-data/DM-02')).json().structure.referenceePar).toEqual([{ id: 'DM-01', titre: 'Client', statut: 'active' }])
    expect((await cmd('enregistrerStructure', corps)).statusCode).toBe(409)
    expect((await cmd('enregistrerStructure', { ...corps, revision: 1, extra: 1 })).statusCode).toBe(400)
    expect((await cmd('enregistrerStructure', { ...corps, revision: 1, valueObjects: [{ cle: 'A B', nom: 'x', cardinalite: 'un', attributs: [] }] })).statusCode).toBe(400)
    const refus = await serveur.inject({ method: 'PATCH', url: '/master-data/DM-01/structure', headers: auth('lecteur'), payload: { ...corps, revision: 1 } })
    expect(refus.statusCode).toBe(403)
  })

  it('conflit de version : 409 avec la révision courante ; la cible se retire par DELETE', async () => {
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    const corps = { id: 'DM-01', face: 'actuel', revision: 0, contenu, maitres: [] }
    expect((await cmd('enregistrerCirculation', corps)).statusCode).toBe(200)
    const conflit = await cmd('enregistrerCirculation', corps)
    expect(conflit.statusCode).toBe(409)
    expect(conflit.json()).toMatchObject({ erreur: { code: 'conflit_version', revision: 1 } })
    expect((await cmd('enregistrerCirculation', { ...corps, face: 'cible' })).json()).toEqual({ revision: 1 })
    expect((await get('/master-data/DM-01')).json().cible).not.toBeNull()
    const r = await serveur.inject({ method: 'DELETE', url: '/master-data/DM-01/circulation/target', headers: auth('arch') })
    expect(r.json()).toEqual({ ok: true })
    expect((await get('/master-data/DM-01')).json().cible).toBeNull()
  })

  it('codes d\'erreur : titre pris et plafond en 409, maître inconnu et graphe incohérent en 400', async () => {
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    const pris = await cmd('creerDonneeMaitre', { titre: 'client', domaine: 'D' })
    expect(pris.statusCode).toBe(409)
    expect(pris.json()).toMatchObject({ erreur: { code: 'titre_deja_pris' } })
    for (let i = 2; i <= 10; i++) expect((await cmd('creerDonneeMaitre', { titre: `Donnée ${String(i)}`, domaine: 'D' })).statusCode).toBe(200)
    const plafond = await cmd('creerDonneeMaitre', { titre: 'Onzième', domaine: 'D' })
    expect(plafond.statusCode).toBe(409)
    expect(plafond.json()).toEqual({ erreur: { code: 'plafond_donnees_maitres', max: 10 } })
    expect((await cmd('enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: 0, contenu, maitres: ['zz'] })).json()).toMatchObject({ erreur: { chemin: 'maitres', detail: 'maitre_inconnu' } })
    const sansCentre = await cmd('enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: 0, contenu: { elements: [boite('crm', 'externe')], relations: [] }, maitres: [] })
    expect(sansCentre.json()).toMatchObject({ erreur: { detail: 'systeme_unique' } })
  })

  it('entrées strictes : id mal formé, champ inconnu, face inconnue, maîtres trop nombreux, q trop long, statut inconnu : 400', async () => {
    expect((await cmd('creerDonneeMaitre', { titre: 'A', domaine: 'D', surprise: 1 })).statusCode).toBe(400)
    expect((await cmd('creerDonneeMaitre', { titre: '', domaine: 'D' })).statusCode).toBe(400)
    expect((await cmd('modifierDonneeMaitre', { id: 'DM-1', titre: 'A' })).statusCode).toBe(400)
    expect((await cmd('modifierDonneeMaitre', { id: '../etc', titre: 'A' })).statusCode).toBe(400)
    expect((await cmd('enregistrerCirculation', { id: 'DM-01', face: 'autre', revision: 0, contenu, maitres: [] })).statusCode).toBe(400)
    expect((await cmd('enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: -1, contenu, maitres: [] })).statusCode).toBe(400)
    expect((await cmd('enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: 0, contenu, maitres: Array.from({ length: 41 }, (_, i) => `b${String(i)}`) })).statusCode).toBe(400)
    expect((await get(`/master-data?q=${'x'.repeat(81)}`)).statusCode).toBe(400)
    expect((await get('/master-data?statut=archivee')).statusCode).toBe(400)
    expect((await get('/master-data/DM-1')).statusCode).toBe(400)
    expect((await get('/master-data/DM-77')).statusCode).toBe(404)
  })

  it('droits : tout rôle reconnu lit, l\'architecte écrit ; sans rôle, tout est refusé', async () => {
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    for (const qui of ['lecteur', 'porteur'] as const) {
      expect((await get('/master-data', qui)).statusCode).toBe(200)
      expect((await get('/master-data/DM-01', qui)).statusCode).toBe(200)
      expect((await cmd('creerDonneeMaitre', { titre: 'Autre', domaine: 'D' }, qui)).statusCode).toBe(403)
      expect((await cmd('modifierDonneeMaitre', { id: 'DM-01', titre: 'Autre' }, qui)).statusCode).toBe(403)
      expect((await cmd('enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: 0, contenu, maitres: [] }, qui)).statusCode).toBe(403)
      expect((await cmd('retirerCibleCirculation', { id: 'DM-01' }, qui)).statusCode).toBe(403)
      expect((await cmd('proposerMiseEnPageCirculation', { id: 'DM-01', contenu }, qui)).statusCode).toBe(403)
      expect((await cmd('reconstruireCirculationDepuisFichier', { id: 'DM-01', fichier: PNG }, qui)).statusCode).toBe(403)
      expect((await cmd('retirerDonneeMaitre', { id: 'DM-01' }, qui)).statusCode).toBe(403)
      expect((await cmd('restaurerDonneeMaitre', { id: 'DM-01' }, qui)).statusCode).toBe(403)
    }
    expect((await get('/master-data', 'lecteur')).json().gestes.creer).toEqual({ permis: false, raison: 'role' })
    expect((await get('/master-data', 'sansrole')).statusCode).toBeGreaterThanOrEqual(401)
    expect((await get('/master-data', 'inconnu' as never)).statusCode).toBe(401)
  })

  it('extension Architecture inactive : extension_inactive (lecture et écriture)', async () => {
    await demarrer(['budget'])
    const r = await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    expect(r.json()).toEqual({ erreur: { code: 'extension_inactive', extension: 'architecture' } })
    expect([403, 422]).toContain(r.statusCode)
    expect((await get('/master-data')).json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
  })

  it('mise en page proposée : sans assistant, dégradé et rien n\'est écrit', async () => {
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    const r = await serveur.inject({ method: 'POST', url: '/master-data/DM-01/circulation/propose-layout', headers: auth('arch'), payload: { contenu, consigne: 'À plat' } })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: true })
    expect(r.json().positions.map((p: { cle: string }) => p.cle).sort()).toEqual(['crm', 'donnee'])
    expect((await get('/master-data/DM-01')).json().circulation.revision).toBe(0)
    expect((await cmd('proposerMiseEnPageCirculation', { id: 'DM-01', contenu, precedente: [{ cle: 'a', x: -1, y: 0 }] })).statusCode).toBe(400)
  })
})

describe('refaire la circulation depuis un fichier (API)', () => {
  const lue = JSON.stringify({
    boites: [{ cle: 'crm', nom: 'Gestion des contrats', type: 'application', description: '', technologies: '', position: { x: 40, y: 80 } }],
    flux: [], marques: [{ marque: 'maitre', boites: ['crm'] }], explication: 'Une boîte lue.',
  })
  const importer = (corps: object, qui: keyof typeof UTILISATEURS = 'arch') =>
    serveur.inject({ method: 'POST', url: '/master-data/DM-01/circulation/import', headers: auth(qui), payload: corps })

  it('POST circulation/import : proposition avec boîte centrale, marque maître et rapprochement, sans écriture', async () => {
    await demarrer(undefined, new AssistantFactice([lue]))
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    const r = await importer({ fichier: PNG, consigne: 'Garde les noms' })
    expect(r.statusCode).toBe(200)
    const corps = r.json()
    expect(corps.contenu.elements.map((e: { cle: string; type: string; application: string | null }) => [e.cle, e.type, e.application])).toEqual([['crm', 'application', 'APP-001'], ['donnee', 'systeme', null]])
    expect(corps).toMatchObject({ marques: { maitre: ['crm'] }, rapprochees: ['crm'], explication: 'Une boîte lue.' })
    expect((await get('/master-data/DM-01')).json().circulation.revision).toBe(0)
  })

  it('403 hors architecte, 400 entrée invalide, 404 donnée inconnue, assistant inactif, corps de 2 Mo accepté, 413 au-delà de 30 Mo', async () => {
    await demarrer(undefined, new AssistantFactice([lue, lue]))
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    expect((await importer({ fichier: PNG }, 'porteur')).statusCode).toBe(403)
    for (const corps of [{ fichier: PNG, extra: 1 }, { fichier: '' }, { fichier: PNG, consigne: 'x'.repeat(501) }, { fichier: PNG, diapositive: 0 }, {}]) {
      expect((await importer(corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await serveur.inject({ method: 'POST', url: '/master-data/DM-77/circulation/import', headers: auth('arch'), payload: { fichier: PNG } })).statusCode).toBe(404)
    const deuxMo = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2 * 1024 * 1024)]).toString('base64')
    expect((await importer({ fichier: deuxMo })).statusCode).toBe(200)
    expect((await importer({ fichier: 'A'.repeat(31 * 1024 * 1024) })).statusCode).toBe(413)
    await demarrer()
    await cmd('creerDonneeMaitre', { titre: 'Client', domaine: 'D' })
    const sans = await importer({ fichier: PNG })
    expect(sans.statusCode).toBe(400)
    expect(sans.json()).toMatchObject({ erreur: { detail: 'assistant_inactif' } })
  })
})
