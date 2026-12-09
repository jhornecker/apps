import {
  AssistantFactice, ConnaissanceMemoire, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire,
  AleatoireFixe, ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type TourScripte, type Utilisateur,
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
      conversationnel: assistant, conversations, connaissance: new ConnaissanceMemoire(), aleatoire: new AleatoireFixe(),
    },
  })
  const post = (url: string, payload: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url, headers: auth(qui), payload: payload as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const creer = async (qui = 'arch'): Promise<string> => (await post('/commandes/creerConversation', {}, qui)).json<{ id: string }>().id
  return { post, get, creer, serveur, traces, conversations, depot }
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
    const a = await demarrer([{ appels: [{ nom: 'lister_objets', entree: { type: 'decision' } }] }, { texte: 'Aucun.' }])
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

const MD = Buffer.from('# Cible\n\nLe portail partenaires est une initiative.\n').toString('base64')
const PROPOSE = { objets: [{ cle: 'o1', type: 'initiative', champs: { titre: 'Portail partenaires', categorie: 'evolution' } }] }

describe('POST /commandes/deposerFichierChat', () => {
  it('dépose un fichier md (architecte), le refuse à un lecteur, à un autre utilisateur, hors liste et mal formé', async () => {
    const a = await demarrer()
    const id = await a.creer()
    const ok = await a.post('/commandes/deposerFichierChat', { conversation: id, nom: 'cible.md', contenuBase64: MD })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ id: 'F1', nom: 'cible.md', format: 'md' })
    expect(JSON.stringify(ok.json())).not.toContain('portail')
    expect((await a.post('/commandes/deposerFichierChat', { conversation: id, nom: 'x.exe', contenuBase64: MD })).statusCode).toBe(422)
    expect((await a.post('/commandes/deposerFichierChat', { conversation: id, nom: 'cible.md', contenuBase64: MD }, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/deposerFichierChat', { conversation: id, nom: 'cible.md', contenuBase64: MD }, 'autre')).statusCode).toBe(404)
    expect((await a.post('/commandes/deposerFichierChat', { conversation: '../x', nom: 'a.md', contenuBase64: MD })).statusCode).toBe(400)
    expect((await a.post('/commandes/deposerFichierChat', { conversation: id, nom: 'a.md' })).statusCode).toBe(400)
  })
})

describe('POST /commandes/retirerFichierChat (UX-E13-L6, § 22, contrat)', () => {
  it('la route existe et valide son entrée ; le lecteur est refusé (403) ; le corps est un bouchon (non_implemente)', async () => {
    const a = await demarrer()
    const id = await a.creer()
    const corps = { conversation: id, fichier: 'F1' }
    expect((await a.post('/commandes/retirerFichierChat', corps, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/retirerFichierChat', { conversation: '../x', fichier: 'F1' })).statusCode).toBe(400)
    expect((await a.post('/commandes/retirerFichierChat', { conversation: id, fichier: 'cible.md' })).statusCode).toBe(400)
    expect((await a.post('/commandes/retirerFichierChat', { ...corps, nom: 'x' })).statusCode).toBe(400)
    const bouchon = await a.post('/commandes/retirerFichierChat', corps)
    expect(bouchon.statusCode).toBe(400)
    expect(JSON.stringify(bouchon.json())).toContain('non_implemente')
  })
})

describe('création par conversation (routes)', () => {
  const proposer = async () => {
    const a = await demarrer([{ appels: [{ nom: 'proposer_creation', entree: PROPOSE }] }])
    const id = await a.creer()
    await a.post('/chat/messages', { conversation: id, texte: 'Crée une initiative' })
    const vue = (await a.get(`/chat/conversations/${id}`)).json<{ propositions: { id: string; jeton: string }[] }>()
    return { a, id, p: vue.propositions[0] }
  }
  it('la proposition n\'écrit rien ; la confirmation crée avec l\'identité de l\'utilisateur ; une rejouée est refusée', async () => {
    const { a, id, p } = await proposer()
    expect(p?.jeton).toMatch(/^[0-9a-f]{48}$/)
    expect(await a.depot.lister('initiative')).toEqual([])
    const c = { conversation: id, proposition: 'PRO-1', jeton: p?.jeton }
    const r = await a.post('/commandes/confirmerProposition', c)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statut: 'executee', jeton: null, resultat: [{ cle: 'o1', id: 'INI-001' }] })
    expect((await a.depot.lister('initiative'))[0]).toMatchObject({ creePar: 'a.durand', tags: ['chat-ia'] })
    expect((await a.post('/commandes/confirmerProposition', c)).statusCode).toBe(409)
  })
  it('refuse : lecteur (403), autre utilisateur (404), mauvais jeton (400), corps invalide (400)', async () => {
    const { a, id, p } = await proposer()
    const c = { conversation: id, proposition: 'PRO-1', jeton: p?.jeton }
    expect((await a.post('/commandes/confirmerProposition', c, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/confirmerProposition', c, 'autre')).statusCode).toBe(404)
    expect((await a.post('/commandes/confirmerProposition', { ...c, jeton: 'f'.repeat(48) })).statusCode).toBe(400)
    expect((await a.post('/commandes/confirmerProposition', { ...c, extra: 1 })).statusCode).toBe(400)
    expect(await a.depot.lister('initiative')).toEqual([])
  })
  it('annule ; la correction par formulaire est refusée pour une création alignée', async () => {
    const { a, id, p } = await proposer()
    // Une création alignée (L2) n'a plus de formulaire : « Corriger » passe par le chat (RG-CRE-04).
    const m = await a.post('/commandes/modifierProposition', { conversation: id, proposition: 'PRO-1', jeton: p?.jeton, modifications: [{ cle: 'o1', champs: { titre: 'Autre titre' } }] })
    expect(m.statusCode).toBe(400)
    expect(m.json()).toMatchObject({ erreur: { detail: 'creation_non_modifiable' } })
    const x = await a.post('/commandes/annulerProposition', { conversation: id, proposition: 'PRO-1' })
    expect(x.json()).toMatchObject({ statut: 'annulee', jeton: null })
  })
  it('le jeton n\'est rendu qu\'à son propriétaire et seulement tant que la proposition est en attente', async () => {
    const { a, id, p } = await proposer()
    await a.post('/commandes/confirmerProposition', { conversation: id, proposition: 'PRO-1', jeton: p?.jeton })
    const vue = (await a.get(`/chat/conversations/${id}`)).json<{ propositions: { jeton: string | null }[] }>()
    expect(vue.propositions[0]?.jeton).toBeNull()
    expect((await a.get(`/chat/conversations/${id}`, 'autre')).statusCode).toBe(404)
  })
})

describe('réponse à une question de correspondance (UX-E13-L2, contrat)', () => {
  it('`reponse` est facultative et stricte ; une forme invalide est refusée avant le flux', async () => {
    const a = await demarrer([{ texte: 'ok' }])
    const id = await a.creer()
    // Une réponse à une question inconnue est refusée avant le flux ; celle d'une question réelle est acceptée.
    const inconnue = await a.post('/chat/messages', { conversation: id, texte: 'Créer Digital', reponse: { correspondance: 'COR-1', choix: { genre: 'creer' } } })
    expect(inconnue.statusCode).toBe(400)
    expect(inconnue.json()).toMatchObject({ erreur: { detail: 'correspondance_invalide' } })
    const c = await a.conversations.lire('a.durand', id as never)
    if (c === undefined) throw new Error('conversation absente')
    await a.conversations.ecrire({
      ...c,
      correspondances: [{ id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: { type: 'initiative', id: null, titre: null }, proche: null, existantes: [{ code: 'finance', nombre: 4 }], creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' }, occurrences: 1, statut: 'en_attente', choix: null, creeLe: '2026-12-08T10:00:00.000Z' }],
    })
    const bonne = await a.post('/chat/messages', { conversation: id, texte: 'Créer le portefeuille « Digital »', reponse: { correspondance: 'COR-1', choix: { genre: 'creer' } } })
    expect(bonne.statusCode).toBe(200)
    for (const reponse of [{ correspondance: 'x', choix: { genre: 'creer' } }, { correspondance: 'COR-1' }, { correspondance: 'COR-1', choix: { genre: 'autre' } }, { correspondance: 'COR-1', choix: { genre: 'creer' }, extra: 1 }]) {
      expect((await a.post('/chat/messages', { conversation: id, texte: 'x', reponse })).statusCode).toBe(400)
    }
  })
  it('la conversation rend `correspondances` et ses propositions avec `creation`, sans compléments', async () => {
    const a = await demarrer()
    const id = await a.creer()
    const c = await a.conversations.lire('a.durand', id as never)
    if (c === undefined) throw new Error('conversation absente')
    const carte = { cle: 'o1', type: 'nc' as const, titre: 'T', lignes: [], liens: [], alertes: [], infos: [] }
    await a.conversations.ecrire({
      ...c,
      correspondances: [{ id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: { type: 'initiative', id: null, titre: null }, proche: null, existantes: [{ code: 'finance', nombre: 4 }], creation: { possible: false, raison: 'non_autorise', code: null, libelle: null }, occurrences: 1, statut: 'en_attente', choix: null, creeLe: '2026-12-08T10:00:00.000Z' }],
      propositions: [{
        id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: '2026-12-08T10:00:00.000Z', expireLe: '2099-01-01T00:00:00.000Z', statut: 'en_attente', fondeeSurDonnees: false,
        objets: [{ cle: 'o1', type: 'nc', champs: { titre: 'T' }, liens: [], fichiers: [] }], synthese: [], resultat: [], erreur: null, collecte: null, modification: null, masse: null, raisonAnnulation: null,
        creation: { objets: [carte], complements: [{ cle: 'o1', changements: [{ champ: 'priorite', valeur: 'p1' }] }], bilan: [] },
        prealables: [{ genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }],
      }],
    })
    const r = await a.get(`/chat/conversations/${id}`)
    expect(r.statusCode).toBe(200)
    const vue = r.json<{ correspondances: { id: string }[]; propositions: { modifiable: boolean; creation: unknown; prealables: unknown[] }[] }>()
    expect(vue.correspondances.map((x) => x.id)).toEqual(['COR-1'])
    expect(vue.propositions[0]).toMatchObject({ modifiable: false, creation: { objets: [carte], bilan: [] } })
    expect(vue.propositions[0]?.prealables).toHaveLength(1)
    expect(r.body).not.toContain('complements')
  })
})
