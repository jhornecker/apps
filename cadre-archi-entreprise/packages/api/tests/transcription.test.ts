import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, JournalIaMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, SourceTranscriptionsMemoire, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { TranscriptionsManuelle } from '@cadre/adaptateur-transcriptions'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { Objet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dupont', roles: ['decideur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const b64 = (t: string) => Buffer.from(t).toString('base64')

const demarrer = async (avecTeams = true, assistant?: AssistantFactice) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const teams = new SourceTranscriptionsMemoire('teams', { reference: 'teams:t1', intervenants: ['Alice'], segments: [{ locuteur: 'Alice', debut: null, texte: 'Accepté.' }] })
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, assistant, traces: new JournalIaMemoire(), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      transcriptions: { manuel: new TranscriptionsManuelle(), ...(avecTeams ? { teams } : {}) }, fournisseurDefaut: 'teams',
    },
  })
  const post = (usecase: string, payload: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, payload as object), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const revue = (await post('planifierRevue', { organe: 'design_authority', date: '2026-12-03', dureeMin: 90 })).json().id as string
  return { post, get, revue, depot }
}
const valider = async (d: Awaited<ReturnType<typeof demarrer>>) => d.post('validerOrdreDuJour', { revue: d.revue, sujets: [] })

describe('transcription des revues (API)', () => {
  it('importe un fichier déposé, relit la transcription, rend l\'invitation avec la mention', async () => {
    const d = await demarrer()
    await valider(d)
    const r = await d.post('importerTranscription', { revue: d.revue, fournisseur: 'manuel', fichier: { nom: 'seance.txt', contenuBase64: b64('Alice: Bonjour\nBob: Accepté') } })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ transcription: { fournisseur: 'manuel', nombreSegments: 2, intervenants: ['Alice', 'Bob'] }, piece: { nom: `transcription-${d.revue}.md` } })
    const lu = await d.get(`/instances/${d.revue}/transcription`, 'decideur')
    expect(lu.json()).toMatchObject({ vue: { transcription: { revue: d.revue, segments: [{ texte: 'Bonjour' }, { texte: 'Accepté' }] } } })
    expect((await d.get(`/instances/${d.revue}/invitation`)).json().texte).toContain('enregistrée et transcrite')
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
    expect((await d.get(`/instances/${d.revue}/transcription`, 'porteur')).statusCode).toBe(403)
    expect((await d.get(`/instances/${d.revue}/invitation`, 'decideur')).statusCode).toBe(403)
    expect((await d.get('/instances/REV-2026-99/transcription')).statusCode).toBe(404)
    expect((await d.get(`/instances/${d.revue}/transcription`)).json()).toEqual({ vue: null })
  })
})

const COMMUN = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const SORTIE = JSON.stringify({
  issues: [{ adr: 'ADR-001', issue: 'accepte', segment: 2, extrait: 'Nous acceptons', motif: 'Décision claire.' }],
  actions: [{ libelle: 'Envoyer le compte rendu', responsable: 'Dominique', echeance: '2026-12-10', segment: 2, extrait: 'Dominique enverra' }],
})

describe('issues et actions proposées (API)', () => {
  it('propose, valide (architecte) puis applique (décideur) ; le statut ne change qu\'à l\'application', async () => {
    const d = await demarrer(true, new AssistantFactice([SORTIE]))
    await valider(d)
    await d.depot.ecrire(Objet.parse({ ...COMMUN, id: 'ADR-001', type: 'decision', typeDecision: 'adr', statut: 'soumise', decideur: 'DSI', titre: 'Choix du SaaS', liens: [{ type: 'inscrit_a', cible: d.revue, ordre: 1, dureeMin: null, issue: null }] }), 'x')
    const fichier = { nom: 's.txt', contenuBase64: b64('Alice: Bonjour\nBob: Nous acceptons. Dominique enverra le compte rendu.') }
    expect((await d.post('importerTranscription', { revue: d.revue, fournisseur: 'manuel', fichier })).statusCode).toBe(200)
    const p = await d.post('proposerIssuesDepuisTranscription', { revue: d.revue })
    expect(p.statusCode).toBe(200)
    expect(p.json()).toMatchObject({ degrade: false, propositions: { issues: [{ adr: 'ADR-001', statut: 'propose', citation: { segment: 2 } }], actions: [{ statut: 'propose' }] } })
    const v = await d.post('validerPropositionsRevue', { revue: d.revue, issues: [{ adr: 'ADR-001', decision: 'retenir' }], actions: [{ index: 0, decision: 'retenir' }] })
    expect(v.json()).toMatchObject({ actionsAjoutees: 1, propositions: { issues: [{ statut: 'retenue', issueRetenue: 'accepte' }] } })
    expect((await d.post('appliquerIssuesRetenues', { revue: d.revue }, 'arch')).statusCode).toBe(403)
    const a = await d.post('appliquerIssuesRetenues', { revue: d.revue }, 'decideur')
    expect(a.json()).toEqual({ appliquees: ['ADR-001'], refusees: [] })
    expect((await d.get(`/instances/${d.revue}/propositions`, 'decideur')).json()).toMatchObject({ vue: { obsolete: false, propositions: { issues: [{ statut: 'appliquee' }] } } })
  })

  it('mode dégradé sans assistant ; 400, 403, 404, 409', async () => {
    const d = await demarrer()
    expect((await d.post('proposerIssuesDepuisTranscription', { revue: d.revue })).statusCode).toBe(409)
    await valider(d)
    expect((await d.post('proposerIssuesDepuisTranscription', { revue: d.revue })).statusCode).toBe(400)
    await d.post('importerTranscription', { revue: d.revue, fournisseur: 'manuel', fichier: { nom: 's.txt', contenuBase64: b64('Alice: x') } })
    expect((await d.post('proposerIssuesDepuisTranscription', { revue: d.revue })).json()).toEqual({ degrade: true, propositions: null })
    expect((await d.post('proposerIssuesDepuisTranscription', { revue: d.revue }, 'decideur')).statusCode).toBe(403)
    expect((await d.post('proposerIssuesDepuisTranscription', { revue: 'REV-2026-99' })).statusCode).toBe(404)
    for (const corps of [{ revue: d.revue, issues: [], actions: [], extra: 1 }, { revue: '../x', issues: [], actions: [] }, { revue: d.revue, issues: [{ adr: 'ADR-001', decision: 'peut-etre' }], actions: [] }]) {
      expect((await d.post('validerPropositionsRevue', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await d.get(`/instances/${d.revue}/propositions`, 'lecteur')).statusCode).toBe(403)
    expect((await d.get(`/instances/${d.revue}/propositions`)).json()).toEqual({ vue: null })
  })
})

describe('commentaires importés (API)', () => {
  it('importe un passage sur un ADR inscrit, ignore un doublon, refuse hors revue ; 400, 403', async () => {
    const d = await demarrer()
    await valider(d)
    await d.depot.ecrire(Objet.parse({ ...COMMUN, id: 'ADR-001', type: 'decision', typeDecision: 'adr', statut: 'soumise', decideur: 'DSI', titre: 'Choix du SaaS', liens: [{ type: 'inscrit_a', cible: d.revue, ordre: 1, dureeMin: null, issue: null }] }), 'x')
    await d.post('importerTranscription', { revue: d.revue, fournisseur: 'manuel', fichier: { nom: 's.txt', contenuBase64: b64('Alice: Bonjour\nBob: Nous acceptons.') } })
    const corps = { revue: d.revue, commentaires: [{ objet: 'ADR-001', segments: [2], note: 'Décision actée' }] }
    expect((await d.post('importerCommentaires', corps)).json()).toEqual({ importes: [{ objet: 'ADR-001', segments: [2] }], ignores: [] })
    expect((await d.post('importerCommentaires', corps)).json()).toEqual({ importes: [], ignores: [{ objet: 'ADR-001', segments: [2] }] })
    const adr = await d.depot.lire('ADR-001' as never)
    expect(adr.ok && adr.valeur.commentaires).toMatchObject([{ auteur: 'a.durand', source: d.revue, texte: expect.stringContaining('> Bob : Nous acceptons.') }])
    expect((await d.post('importerCommentaires', { ...corps, commentaires: [{ objet: 'ADR-002', segments: [1] }] })).statusCode).toBe(400)
    expect((await d.post('importerCommentaires', corps, 'decideur')).statusCode).toBe(403)
    for (const mauvais of [{ ...corps, commentaires: [] }, { ...corps, commentaires: [{ objet: 'ADR-001', segments: [0] }] }, { ...corps, commentaires: [{ objet: 'ADR-001', segments: [1], extra: 1 }] }]) {
      expect((await d.post('importerCommentaires', mauvais)).statusCode, JSON.stringify(mauvais)).toBe(400)
    }
  })
})
