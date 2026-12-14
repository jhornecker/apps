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
