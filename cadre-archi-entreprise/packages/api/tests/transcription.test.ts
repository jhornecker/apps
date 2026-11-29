import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, SourceTranscriptionsMemoire, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { TranscriptionsManuelle } from '@cadre/adaptateur-transcriptions'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dupont', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const b64 = (t: string) => Buffer.from(t).toString('base64')

const demarrer = async (avecTeams = true) => {
  const horloge = new HorlogeFixe()
  const teams = new SourceTranscriptionsMemoire('teams', { reference: 'teams:t1', intervenants: ['Alice'], segments: [{ locuteur: 'Alice', debut: null, texte: 'Accepté.' }] })
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      transcriptions: { manuel: new TranscriptionsManuelle(), ...(avecTeams ? { teams } : {}) }, fournisseurDefaut: 'teams',
    },
  })
  const post = (usecase: string, payload: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: payload as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const revue = (await post('planifierRevue', { instance: 'design_authority', date: '2026-12-03', dureeMin: 90 })).json().id as string
  return { post, get, revue }
}
const valider = async (d: Awaited<ReturnType<typeof demarrer>>) => d.post('validerOrdreDuJour', { revue: d.revue, sujets: [] })

describe('transcription des revues (API)', () => {
  it('importe un fichier déposé, relit la transcription, rend l\'invitation avec la mention', async () => {
    const d = await demarrer()
    await valider(d)
    const r = await d.post('importerTranscription', { revue: d.revue, fournisseur: 'manuel', fichier: { nom: 'seance.txt', contenuBase64: b64('Alice: Bonjour\nBob: Accepté') } })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ transcription: { fournisseur: 'manuel', nombreSegments: 2, intervenants: ['Alice', 'Bob'] }, piece: { nom: `transcription-${d.revue}.md` } })
    const lu = await d.get(`/revues/${d.revue}/transcription`, 'decideur')
    expect(lu.json()).toMatchObject({ vue: { transcription: { revue: d.revue, segments: [{ texte: 'Bonjour' }, { texte: 'Accepté' }] } } })
    expect((await d.get(`/revues/${d.revue}/invitation`)).json().texte).toContain('enregistrée et transcrite')
    expect((await d.get('/transcriptions/fournisseurs')).json()).toEqual({ fournisseurs: ['teams', 'manuel'], defaut: 'teams' })
  })

  it('Teams par défaut via le port ; source non configurée : 503', async () => {
    const d = await demarrer()
    await valider(d)
    expect((await d.post('importerTranscription', { revue: d.revue, fournisseur: 'teams', reunion: 'https://teams.microsoft.com/l/x' })).statusCode).toBe(200)
    const sans = await demarrer(false)
    await valider(sans)
    expect((await sans.post('importerTranscription', { revue: sans.revue, fournisseur: 'teams', reunion: 'x' })).statusCode).toBe(503)
  })

  it('403 hors architecte ; 400 entrée invalide ; 409 revue planifiée ; 404 revue inconnue ; 422 fichier refusé ; lecture refusée au porteur', async () => {
    const d = await demarrer()
    const corps = { revue: d.revue, fournisseur: 'manuel', fichier: { nom: 'a.txt', contenuBase64: b64('Alice: x') } }
    expect((await d.post('importerTranscription', corps)).statusCode).toBe(409)
    await valider(d)
    expect((await d.post('importerTranscription', corps, 'decideur')).statusCode).toBe(403)
    for (const mauvais of [{ ...corps, fournisseur: 'zoom' }, { ...corps, revue: '../x' }, { ...corps, extra: 1 }, { ...corps, reunion: 'x'.repeat(2049) }]) {
      expect((await d.post('importerTranscription', mauvais)).statusCode, JSON.stringify(mauvais)).toBe(400)
    }
    expect((await d.post('importerTranscription', { ...corps, revue: 'REV-2026-99' })).statusCode).toBe(404)
    expect((await d.post('importerTranscription', { ...corps, fichier: { nom: 'a.exe', contenuBase64: b64('x') } })).statusCode).toBe(422)
    expect((await d.get(`/revues/${d.revue}/transcription`, 'porteur')).statusCode).toBe(403)
    expect((await d.get(`/revues/${d.revue}/invitation`, 'decideur')).statusCode).toBe(403)
    expect((await d.get('/revues/REV-2026-99/transcription')).statusCode).toBe(404)
    expect((await d.get(`/revues/${d.revue}/transcription`)).json()).toEqual({ vue: null })
  })
})
