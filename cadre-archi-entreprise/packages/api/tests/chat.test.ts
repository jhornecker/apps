import {
  AssistantFactice, ConnaissanceMemoire, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire,
  ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type TourScripte, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
  autre: { id: 'z.autre', roles: ['architecte'] },
  sans: { id: 'x.sans', roles: [] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (tours: readonly (TourScripte | { code: "assistant_indisponible" } | { code: "quota_atteint" } | { code: "assistant_erreur"; statut?: number; raison?: string })[] = [], actif = true) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const assistant = new AssistantFactice([], actif, tours as never)
  const traces = new JournalIaMemoire()
  const conversations = new DepotConversationsMemoire()
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), assistant, traces, rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      conversationnel: assistant, conversations, connaissance: new ConnaissanceMemoire(),
    },
  })
  const post = (url: string, payload: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url, headers: auth(qui), payload: payload as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const creer = async (qui = 'arch'): Promise<string> => (await post('/commandes/creerConversation', {}, qui)).json<{ id: string }>().id
  return { post, get, creer, serveur, traces, conversations }
}

const evenements = (corps: string): { type: string; [k: string]: unknown }[] =>
  corps.split('\n\n').filter((b) => b.startsWith('event:')).map((b) => JSON.parse(b.split('\n')[1]?.slice(6) ?? '{}') as { type: string })

describe('GET /chat/etat', () => {
  it('dit si l\'assistant est actif ; tout rôle reconnu peut le lire, sans jeton non', async () => {
    const a = await demarrer()
    expect((await a.get('/chat/etat', 'lecteur')).json()).toMatchObject({ actif: true, limites: { messageCaracteres: 4000 } })
    expect((await (await demarrer([], false)).get('/chat/etat')).json()).toMatchObject({ actif: false })
    expect((await a.serveur.inject({ method: 'GET', url: '/chat/etat' })).statusCode).toBe(401)
    expect((await a.get('/chat/etat', 'sans')).statusCode).toBe(403)
  })
})

describe('conversations', () => {
  it('crée, liste, lit et supprime, et ne rend jamais la conversation d\'un autre (404, même pour un architecte)', async () => {
    const a = await demarrer()
    const id = await a.creer('lecteur')
    expect(id).toMatch(/^CNV-[0-9a-f]{12}$/)
    expect((await a.get('/chat/conversations', 'lecteur')).json()).toHaveLength(1)
    expect((await a.get(`/chat/conversations/${id}`, 'lecteur')).json()).toMatchObject({ id, messages: [], enCours: false, propositions: [] })
    expect((await a.get(`/chat/conversations/${id}`, 'arch')).statusCode).toBe(404)
    expect((await a.get('/chat/conversations', 'arch')).json()).toEqual([])
    expect((await a.post('/commandes/supprimerConversation', { id }, 'arch')).statusCode).toBe(404)
    expect((await a.post('/commandes/supprimerConversation', { id }, 'lecteur')).statusCode).toBe(200)
    expect((await a.get(`/chat/conversations/${id}`, 'lecteur')).statusCode).toBe(404)
  })

  it('valide les identifiants et refuse les champs inconnus', async () => {
    const a = await demarrer()
    expect((await a.get('/chat/conversations/..%2F..%2Fetc', 'arch')).statusCode).toBe(400)
    expect((await a.post('/commandes/supprimerConversation', { id: 'x' })).statusCode).toBe(400)
    expect((await a.post('/commandes/creerConversation', { extra: 1 })).statusCode).toBe(400)
  })
})

describe('POST /chat/messages (flux SSE)', () => {
  it('répond en text/event-stream avec les événements dans l\'ordre, et enregistre le tour', async () => {
    const a = await demarrer([{ texte: 'Je regarde.', appels: [{ nom: 'flash' }] }, { texte: 'Voici le flash.' }])
    const id = await a.creer()
    const r = await a.post('/chat/messages', { conversation: id, texte: 'Le flash ?' })
    expect(r.statusCode).toBe(200)
    expect(r.headers['content-type']).toContain('text/event-stream')
    expect(r.headers['cache-control']).toContain('no-store')
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(evenements(r.body).map((e) => e.type)).toEqual(['debut', 'texte', 'outil', 'outil', 'texte', 'fin'])
    expect(evenements(r.body).at(-1)).toEqual({ type: 'fin', degrade: false })
    const conv = (await a.get(`/chat/conversations/${id}`)).json<{ messages: { role: string }[]; enCours: boolean }>()
    expect(conv.messages.map((m) => m.role)).toEqual(['utilisateur', 'assistant', 'assistant'])
    expect(conv.enCours).toBe(false)
    expect(a.traces.traces).toHaveLength(2)
  })

  it('un lecteur converse avec ses droits : l\'outil s\'exécute pour lui', async () => {
    const a = await demarrer([{ appels: [{ nom: 'lister_objets', entree: { type: 'adr' } }] }, { texte: 'Aucun.' }])
    const id = await a.creer('lecteur')
    const r = await a.post('/chat/messages', { conversation: id, texte: 'Les ADR ?' }, 'lecteur')
    expect(evenements(r.body)).toContainEqual({ type: 'outil', nom: 'lister_objets', statut: 'ok' })
  })

  it('répond « dégradé » sans fournisseur, rien n\'est écrit', async () => {
    const a = await demarrer([], false)
    const id = await a.creer()
    const r = await a.post('/chat/messages', { conversation: id, texte: 'Bonjour' })
    expect(r.statusCode).toBe(200)
    expect(evenements(r.body)).toEqual([{ type: 'fin', degrade: true }])
    expect((await a.get(`/chat/conversations/${id}`)).json()).toMatchObject({ messages: [] })
  })

  it('refuse avant le flux : 401 sans jeton, 403 sans rôle, 404 conversation d\'un autre, 400 entrée invalide, 409 tour en cours, 413 corps trop gros', async () => {
    const a = await demarrer([{ texte: 'ok' }])
    const id = await a.creer()
    expect((await a.serveur.inject({ method: 'POST', url: '/chat/messages', payload: { conversation: id, texte: 'x' } })).statusCode).toBe(401)
    expect((await a.post('/chat/messages', { conversation: id, texte: 'x' }, 'sans')).statusCode).toBe(403)
    expect((await a.post('/chat/messages', { conversation: id, texte: 'x' }, 'autre')).statusCode).toBe(404)
    for (const corps of [{}, { conversation: id }, { conversation: '../x', texte: 'x' }, { conversation: id, texte: 'x', extra: 1 }, { conversation: id, texte: '   ' }]) {
      expect((await a.post('/chat/messages', corps)).statusCode).toBe(400)
    }
    expect((await a.post('/chat/messages', { conversation: id, texte: 'x'.repeat(4001) })).statusCode).toBe(400)
    expect((await a.post('/chat/messages', { conversation: id, texte: 'x'.repeat(70_000) })).statusCode).toBe(413)
    // Un tour déjà en cours (début récent) bloque le suivant.
    const c = await a.conversations.lire('a.durand', id)
    if (c !== undefined) await a.conversations.ecrire({ ...c, enCours: new Date().toISOString() })
    const occupe = await a.post('/chat/messages', { conversation: id, texte: 'x' })
    expect(occupe.statusCode).toBe(409)
    expect(occupe.json()).toMatchObject({ erreur: { code: 'etat_incompatible' } })
  })

  it('une erreur du fournisseur est un événement « erreur » sans détail, et le tour est clos', async () => {
    const a = await demarrer([{ code: 'assistant_erreur', statut: 500, raison: 'secret interne' }])
    const id = await a.creer()
    const r = await a.post('/chat/messages', { conversation: id, texte: 'x' })
    expect(evenements(r.body).map((e) => e.type)).toEqual(['debut', 'erreur', 'fin'])
    expect(r.body).not.toContain('secret interne')
    expect((await a.get(`/chat/conversations/${id}`)).json()).toMatchObject({ enCours: false })
  })
})
