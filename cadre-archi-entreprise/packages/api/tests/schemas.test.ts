import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const el = (cle: string, type: string) => ({ cle, nom: cle, type, description: '', application: null })
const SORTIE = JSON.stringify({ elements: [el('u', 'personne'), el('s', 'systeme')], relations: [{ de: 'u', vers: 's', libelle: 'utilise', technologie: '' }] })

const demarrer = async (assistant?: AssistantFactice) => {
  const horloge = new HorlogeFixe()
  const rendu = new RenduFactice()
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), assistant, traces: new JournalIaMemoire(), rendu,
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
  const post = (usecase: string, payload: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, payload as object), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
  return { post, get, rendu }
}

describe('schémas C1 et C2 (API)', () => {
  it('génère, lit (avec disposition), régénère avec une source modifiée', async () => {
    const { post, get, rendu } = await demarrer(new AssistantFactice([SORTIE]))
    expect((await get('/schemas/INI-001/c1')).json()).toEqual({ schema: null })
    const r = await post('genererSchema', { initiative: 'INI-001', niveau: 'c1' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: false, source: { origine: 'assistant' }, pieces: [{ nom: 'schema-c1-INI-001.pptx' }, { nom: 'schema-c1-INI-001.source.md' }] })
    const lu = (await get('/schemas/INI-001/c1', 'lecteur')).json()
    expect(lu.schema.disposition.noeuds).toHaveLength(2)
    const g = await post('regenererSchema', { initiative: 'INI-001', niveau: 'c1', contenu: { elements: [el('s', 'systeme')], relations: [] } })
    expect(g.json()).toMatchObject({ source: { origine: 'manuel' } })
    expect(rendu.schemas).toHaveLength(2)
  })

  it('mode dégradé sans assistant ; 403 hors architecte ; 400 entrée invalide ; 404 initiative inconnue', async () => {
    const { post, get } = await demarrer()
    expect((await post('genererSchema', { initiative: 'INI-001', niveau: 'c2' })).json()).toMatchObject({ degrade: true, source: { origine: 'faits' } })
    expect((await post('genererSchema', { initiative: 'INI-001', niveau: 'c2' }, 'porteur')).statusCode).toBe(403)
    expect((await post('regenererSchema', { initiative: 'INI-001', niveau: 'c2' }, 'lecteur')).statusCode).toBe(403)
    for (const corps of [{ initiative: 'INI-001', niveau: 'c3' }, { initiative: '../x', niveau: 'c1' }, { initiative: 'INI-001', niveau: 'c1', extra: 1 }, { initiative: 'INI-001', niveau: 'c1', precision: 'x'.repeat(1001) }]) {
      expect((await post('genererSchema', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await get('/schemas/INI-001/c9')).statusCode).toBe(400)
    expect((await get('/schemas/INI-099/c1')).statusCode).toBe(404)
  })

  it('service de rendu absent : 503, rien d\'écrit', async () => {
    const { post, get, rendu } = await demarrer()
    rendu.erreur = { code: 'rendu_indisponible' }
    expect((await post('genererSchema', { initiative: 'INI-001', niveau: 'c1' })).statusCode).toBe(503)
    expect((await get('/schemas/INI-001/c1')).json()).toEqual({ schema: null })
  })
})

describe('éditeur de graphe : enregistrer et retirer la cible (API)', () => {
  const contenu = { elements: [{ ...el('s', 'systeme'), technologies: 'Java', x: 100, y: 80 }], relations: [] }
  it('PATCH enregistre, 409 sur révision périmée avec la révision et l\'auteur, cible à part, DELETE la retire', async () => {
    const { post, get } = await demarrer()
    const ok = await post('enregistrerSchema', { initiative: 'INI-001', niveau: 'c1', face: 'actuel', revision: 0, contenu })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ revision: 1, source: { origine: 'manuel', face: 'actuel' } })
    const perime = await post('enregistrerSchema', { initiative: 'INI-001', niveau: 'c1', face: 'actuel', revision: 0, contenu })
    expect(perime.statusCode).toBe(409)
    expect(perime.json()).toMatchObject({ erreur: { code: 'conflit_version', revision: 1, par: 'a.durand' } })
    const cible = await post('enregistrerSchema', { initiative: 'INI-001', niveau: 'c1', face: 'cible', revision: 0, contenu })
    expect(cible.json()).toMatchObject({ revision: 1, source: { face: 'cible' }, pieces: [{ nom: 'schema-c1-INI-001.cible.source.md' }] })
    expect((await get('/schemas/INI-001/c1')).json().schema.source.elements[0]).toMatchObject({ x: 100, y: 80, technologies: 'Java' })
    // chemin par ressource et ancien chemin rendent la même lecture, avec cible et écart
    const neuf = (await get('/initiatives/INI-001/schemas/c1')).json()
    expect(neuf).toEqual((await get('/schemas/INI-001/c1')).json())
    expect(neuf.schema).toMatchObject({ revision: 1, derniereVersion: { par: 'a.durand' }, cible: { revision: 1 }, ecart: { fluxAjoutes: [] } })
    expect((await post('retirerCibleSchema', { initiative: 'INI-001', niveau: 'c1' })).json()).toEqual({ ok: true })
    expect((await get('/initiatives/INI-001/schemas/c1')).json().schema).toMatchObject({ cible: null, ecart: null })
  })

  it('403 hors architecte, 400 entrée invalide (face, révision, champ inconnu, position hors borne), cible sans actuel refusée', async () => {
    const { post } = await demarrer()
    const base = { initiative: 'INI-001', niveau: 'c1', face: 'actuel', revision: 0, contenu }
    for (const qui of ['porteur', 'lecteur']) {
      expect((await post('enregistrerSchema', base, qui)).statusCode).toBe(403)
      expect((await post('retirerCibleSchema', { initiative: 'INI-001', niveau: 'c1' }, qui)).statusCode).toBe(403)
    }
    for (const corps of [{ ...base, face: 'autre' }, { ...base, revision: -1 }, { ...base, extra: 1 }, { ...base, contenu: { elements: [{ ...el('s', 'systeme'), x: 30_000, y: 0 }], relations: [] } }]) {
      expect((await post('enregistrerSchema', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('enregistrerSchema', { ...base, face: 'cible' })).statusCode).toBe(400)
  })
})

describe('mise en page par l\'IA (API)', () => {
  const contenu = { elements: [el('u', 'personne'), el('s', 'systeme')], relations: [{ de: 'u', vers: 's', libelle: 'utilise', technologie: '' }] }
  const positions = [{ cle: 'u', x: 60, y: 80 }, { cle: 's', x: 380, y: 80 }]
  it('POST propose-layout : positions vérifiées, dégradé sans assistant, 403 hors architecte, 400 entrée invalide, 404', async () => {
    const { post } = await demarrer(new AssistantFactice([JSON.stringify({ positions, explication: 'Zones.' })]))
    const base = { initiative: 'INI-001', niveau: 'c1', contenu }
    const r = await post('proposerMiseEnPageSchema', base)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ degrade: false, positions, explication: 'Zones.' })
    expect((await post('proposerMiseEnPageSchema', base, 'porteur')).statusCode).toBe(403)
    for (const corps of [{ ...base, extra: 1 }, { ...base, consigne: 'x'.repeat(501) }, { ...base, precedente: [{ cle: 'u', x: -1, y: 0 }] }, { ...base, niveau: 'c9' }]) {
      expect((await post('proposerMiseEnPageSchema', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('proposerMiseEnPageSchema', { ...base, initiative: 'INI-099' })).statusCode).toBe(404)
    const sans = await demarrer()
    expect((await sans.post('proposerMiseEnPageSchema', base)).json()).toMatchObject({ degrade: true, explication: '' })
  })
})

describe('refaire un schéma depuis un fichier (API)', () => {
  const png = (octets: number): string => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(octets)]).toString('base64')
  const boites = [{ cle: 's', nom: 'Portail', type: 'systeme', description: '', technologies: '', position: null }, { cle: 'u', nom: 'Distributeur', type: 'personne', description: '', technologies: '', position: null }]
  const SORTIE_IMAGE = JSON.stringify({ boites, flux: [{ de: 'u', vers: 's', libelle: 'utilise', technologie: '', mode: null }], marques: [], explication: 'Deux boîtes.' })

  it('POST rebuild-from-file : proposition sans écriture, corps de 2 Mo accepté (plafond propre à la route), 403, 400, 404, assistant inactif', async () => {
    const { post, get, rendu } = await demarrer(new AssistantFactice([SORTIE_IMAGE]))
    const r = await post('reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c1', fichier: png(2 * 1024 * 1024), consigne: 'Garde les noms' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ rapprochees: [], marques: {}, explication: 'Deux boîtes.', contenu: { elements: [{ cle: 's' }, { cle: 'u' }] } })
    expect((await get('/schemas/INI-001/c1')).json()).toEqual({ schema: null })
    expect(rendu.schemas).toHaveLength(0)
    expect((await post('reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c1', fichier: png(10) }, 'porteur')).statusCode).toBe(403)
    for (const corps of [{ initiative: 'INI-001', niveau: 'c1', fichier: png(10), extra: 1 }, { initiative: 'INI-001', niveau: 'c1', fichier: png(10), consigne: 'x'.repeat(501) }, { initiative: 'INI-001', niveau: 'c1', fichier: '' }, { initiative: 'INI-001', niveau: 'c9', fichier: png(10) }, { initiative: 'INI-001', niveau: 'c1', fichier: png(10), diapositive: 0 }]) {
      expect((await post('reconstruireSchemaDepuisFichier', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('reconstruireSchemaDepuisFichier', { initiative: 'INI-099', niveau: 'c1', fichier: png(10) })).statusCode).toBe(404)
    const sans = await demarrer()
    const refus = await sans.post('reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c1', fichier: png(10) })
    expect(refus.statusCode).toBe(400)
    expect(refus.json()).toMatchObject({ erreur: { detail: 'assistant_inactif' } })
  })

  it('corps au-delà de 30 Mo : 413 ; image au-delà de 5 Mo : 400 fichier_trop_gros', async () => {
    const { post } = await demarrer(new AssistantFactice([SORTIE_IMAGE]))
    expect((await post('reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c1', fichier: 'A'.repeat(31 * 1024 * 1024) })).statusCode).toBe(413)
    const gros = await post('reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c1', fichier: png(5 * 1024 * 1024 + 1) })
    expect(gros.statusCode).toBe(400)
    expect(gros.json()).toMatchObject({ erreur: { detail: 'fichier_trop_gros' } })
  })
})

describe('dossier d\'architecture (API)', () => {
  it('génère une photographie versionnée, dégradée sans assistant ; 400, 403, 404, 503', async () => {
    const { post, rendu } = await demarrer()
    const r = await post('genererDossier', { initiative: 'INI-001', format: 'docx' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: true, version: 1, piece: { nom: 'dossier-INI-001-v1.docx' } })
    expect((await post('genererDossier', { initiative: 'INI-001', format: 'docx' })).json()).toMatchObject({ version: 2 })
    expect(rendu.dossiers).toHaveLength(2)
    for (const corps of [{ initiative: 'INI-001', format: 'pdf' }, { initiative: '../x', format: 'pptx' }, { initiative: 'INI-001', format: 'pptx', extra: 1 }]) {
      expect((await post('genererDossier', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('genererDossier', { initiative: 'INI-001', format: 'pptx' }, 'porteur')).statusCode).toBe(403)
    expect((await post('genererDossier', { initiative: 'INI-099', format: 'pptx' })).statusCode).toBe(404)
    rendu.erreur = { code: 'rendu_indisponible' }
    expect((await post('genererDossier', { initiative: 'INI-001', format: 'pptx' })).statusCode).toBe(503)
  })
})
