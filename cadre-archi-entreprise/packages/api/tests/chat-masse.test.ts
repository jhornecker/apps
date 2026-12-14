import { enRequete } from './requete-commande.ts'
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

export const demarrer = async (tours: readonly (TourScripte | { code: "assistant_indisponible" } | { code: "quota_atteint" } | { code: "assistant_erreur"; statut?: number; raison?: string })[] = [], actif = true) => {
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
  const post = (url: string, payload: unknown, qui = 'arch') => serveur.inject({ ...enRequete(url, payload), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const creer = async (qui = 'arch'): Promise<string> => (await post('/commandes/creerConversation', {}, qui)).json<{ id: string }>().id
  return { post, get, creer, serveur, traces, conversations, depot }
}


// UX-E13-L4 : routes de la mise à jour en masse (confirmer, reprendre, arrêter, lire les lignes) et forme de la proposition rendue.

const proposerMasse = (ids: string[]): TourScripte => ({ appels: [{ nom: 'proposer_masse', entree: { segment: { genre: 'liste', ids }, changements: [{ champ: 'priorite', valeur: 'P2' }] } }] })
const T = '2026-12-08T10:00:00.000Z'

type VueProposition = { id: string; statut: string; jeton: string | null; erreur: { code: string } | null; masse: { bilan: Record<string, number> | null; traitees: number; arretDemande: boolean; gestes: { arreter: boolean }; lignes: Record<string, unknown>[]; pages: number } | null }

/** Trois initiatives créées par l'API puis proposées en masse (priorité P2) par l'assistant scripté. */
const avecMasse = async () => {
  const a = await demarrer([proposerMasse(['INI-001', 'INI-002', 'INI-003'])])
  for (let i = 0; i < 3; i++) await a.post('/commandes/creerInitiative', { titre: `Initiative ${String(i + 1)}`, categorie: 'evolution', portefeuille: 'digital' })
  const id = await a.creer()
  await a.post('/chat/messages', { conversation: id, texte: 'Passe INI-001, INI-002 et INI-003 à P2' })
  const vue = (await a.get(`/chat/conversations/${id}`)).json<{ propositions: VueProposition[] }>()
  const p = vue.propositions[0]
  if (p === undefined || p.jeton === null) throw new Error('proposition de masse absente')
  return { a, id, p, jeton: p.jeton, corps: { conversation: id, proposition: 'PRO-1' } }
}

/** Change l'état de la proposition dans la conversation stockée (un serveur arrêté, une application en cours). */
const poserEtat = async (a: Awaited<ReturnType<typeof demarrer>>, id: string, f: (p: Record<string, unknown>) => Record<string, unknown>): Promise<void> => {
  const c = await a.conversations.lire('a.durand', id as never)
  if (c === undefined) throw new Error('conversation absente')
  await a.conversations.ecrire({ ...c, propositions: c.propositions.map((p) => f(p as never) as never) })
}

describe('POST /commandes/confirmerMasse', () => {
  it('applique avec l\'identité de l\'utilisateur (200), rend le bilan sans jeton, refuse la rejouée (409)', async () => {
    const { a, p, jeton, corps } = await avecMasse()
    expect(p.masse?.bilan).toBeNull()
    const r = await a.post('/commandes/confirmerMasse', { ...corps, jeton })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statut: 'executee', jeton: null, erreur: null, masse: { traitees: 3, bilan: { appliquees: 3, conflits: 0, echecs: 0, nonTentees: 0 }, gestes: { arreter: false } } })
    expect((await a.depot.lister('initiative')).every((i) => (i as { priorite?: string }).priorite === 'p2')).toBe(true)
    expect((await a.post('/commandes/confirmerMasse', { ...corps, jeton })).statusCode).toBe(409)
  })
  it('refuse : mauvais jeton (400, jeton_invalide, rien écrit), lecteur (403), autre utilisateur (404), corps invalide (400)', async () => {
    const { a, jeton, corps } = await avecMasse()
    const mauvais = await a.post('/commandes/confirmerMasse', { ...corps, jeton: 'f'.repeat(48) })
    expect(mauvais.statusCode).toBe(400)
    expect(mauvais.json()).toMatchObject({ erreur: { detail: 'jeton_invalide' } })
    expect((await a.post('/commandes/confirmerMasse', { ...corps, jeton }, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/confirmerMasse', { ...corps, jeton }, 'autre')).statusCode).toBe(404)
    for (const mal of [{ ...corps, jeton, extra: 1 }, { ...corps, jeton: 'x'.repeat(65) }, { conversation: 'CNV-xx', proposition: 'PRO-1', jeton }, { ...corps, proposition: 'PRO-12345678' }]) {
      expect((await a.post('/commandes/confirmerMasse', mal)).statusCode).toBe(400)
    }
    expect((await a.depot.lister('initiative')).some((i) => (i as { priorite?: string }).priorite === 'p2')).toBe(false)
  })
})

describe('POST /commandes/reprendreMasse et /commandes/arreterMasse', () => {
  it('reprend une application interrompue (200), refuse la rejouée (409), le lecteur (403), l\'autre utilisateur (404), un corps invalide (400)', async () => {
    const { a, id, corps } = await avecMasse()
    await poserEtat(a, id, (p) => ({
      ...p, statut: 'echec', erreur: { code: 'masse_interrompue' }, expireLe: '2099-01-01T00:00:00.000Z',
      masse: { ...(p['masse'] as { lignes: object[] }), lignes: (p['masse'] as { lignes: object[] }).lignes.map((l) => ({ ...l, bilan: { statut: 'non_tentee', etapes: [], erreur: null } })) },
    }))
    expect((await a.post('/commandes/reprendreMasse', corps, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/reprendreMasse', corps, 'autre')).statusCode).toBe(404)
    expect((await a.post('/commandes/reprendreMasse', { ...corps, jeton: 'x' })).statusCode).toBe(400)
    const r = await a.post('/commandes/reprendreMasse', corps)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statut: 'executee', erreur: null, masse: { bilan: { appliquees: 3, nonTentees: 0 } } })
    expect((await a.post('/commandes/reprendreMasse', corps)).statusCode).toBe(409)
  })
  it('l\'arrêt : demandé sur une application en cours (200, geste « arrêter » retiré), refusé hors application (409), au lecteur (403), à l\'autre utilisateur (404)', async () => {
    const { a, id, corps } = await avecMasse()
    expect((await a.post('/commandes/arreterMasse', corps)).statusCode).toBe(409)
    await poserEtat(a, id, (p) => ({ ...p, statut: 'en_cours' }))
    expect((await a.get(`/chat/conversations/${id}`)).json<{ propositions: VueProposition[] }>().propositions[0]?.masse).toMatchObject({ arretDemande: false, gestes: { arreter: true } })
    expect((await a.post('/commandes/arreterMasse', corps, 'lecteur')).statusCode).toBe(403)
    expect((await a.post('/commandes/arreterMasse', corps, 'autre')).statusCode).toBe(404)
    expect((await a.post('/commandes/arreterMasse', { ...corps, jeton: 'x' })).statusCode).toBe(400)
    const r = await a.post('/commandes/arreterMasse', corps)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statut: 'en_cours', masse: { arretDemande: true, gestes: { arreter: false } } })
  })
})

describe('forme de la masse rendue et GET /chat/conversations/:id/propositions/:proposition/lignes', () => {
  const NB = 150
  const ligne = (i: number, issue: 'modifiee' | 'refusee' | 'inchangee') => ({
    cible: `INI-${String(100 + i).padStart(3, '0')}`, rang: null, titre: `Initiative ${String(i)}`, empreinte: `emp-${String(i)}`, issue, raison: issue === 'refusee' ? 'statut_final' : null, motif: issue === 'inchangee' ? 'deja_a_cette_valeur' : null,
    champ: issue === 'refusee' ? 'priorite' : null, valeurs: [{ champ: 'priorite', avant: { genre: 'code', code: 'p3' }, apres: { genre: 'code', code: 'p2' } }], cibles: [{ champ: 'priorite', valeur: 'p2' }], bilan: null,
  })
  const grande = async () => {
    const a = await demarrer()
    const id = await a.creer()
    const c = await a.conversations.lire('a.durand', id as never)
    if (c === undefined) throw new Error('conversation absente')
    const lignes = Array.from({ length: NB }, (_, i) => ligne(i, i < 130 ? 'modifiee' : i < 140 ? 'inchangee' : 'refusee'))
    await a.conversations.ecrire({
      ...c,
      propositions: [{
        id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: '2099-01-01T00:00:00.000Z', statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, modification: null, creation: null, prealables: [],
        masse: {
          origine: { genre: 'segment', segment: { origine: 'liste', type: 'initiative', statut: null, filtres: {} }, consigne: [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }] },
          lignes, comptes: { lignes: NB, modifiees: 130, inchangees: 10, refusees: 10 }, alertes: [], infos: [], traitees: 0, bilan: null,
        },
      }] as never,
    })
    return { a, id }
  }

  it('la proposition d\'une masse ne porte ni empreinte ni valeurs cibles, au plus 100 lignes (première page) et le nombre de pages', async () => {
    const { a, id } = await grande()
    const r = await a.get(`/chat/conversations/${id}`)
    expect(r.statusCode).toBe(200)
    expect(r.body).not.toContain('empreinte')
    expect(r.body).not.toContain('emp-')
    expect(r.body).not.toContain('cibles')
    const p = r.json<{ propositions: VueProposition[] }>().propositions[0]
    expect(p?.masse?.lignes).toHaveLength(100)
    expect(p?.masse?.pages).toBe(2)
    expect(p?.masse).toMatchObject({ effectifs: { toutes: NB, refusee: 10, modifiee: 130, inchangee: 10 }, affichage: 'resume', arretDemande: false, gestes: { arreter: false } })
    // Le jeton d'une proposition en attente est rendu à son propriétaire, jamais ailleurs.
    expect(p?.jeton).toBe('a'.repeat(48))
  })

  it('page 1 et 2 dans l\'ordre servi (refusées d\'abord), filtre par classe, hors bornes : page vide', async () => {
    const { a, id } = await grande()
    const base = `/chat/conversations/${id}/propositions/PRO-1/lignes`
    const p1 = (await a.get(base)).json<{ page: number; pages: number; total: number; lignes: { issue: string }[] }>()
    expect(p1).toMatchObject({ page: 1, pages: 2, total: NB })
    expect(p1.lignes).toHaveLength(100)
    expect(p1.lignes[0]?.issue).toBe('refusee')
    const p2 = (await a.get(`${base}?page=2`)).json<{ page: number; lignes: unknown[] }>()
    expect(p2.page).toBe(2)
    expect(p2.lignes).toHaveLength(50)
    expect((await a.get(`${base}?page=2`)).body).not.toContain('empreinte')
    const refusees = (await a.get(`${base}?issue=refusee`)).json<{ total: number; pages: number; lignes: { issue: string }[] }>()
    expect(refusees).toMatchObject({ total: 10, pages: 1 })
    expect(refusees.lignes.every((l) => l.issue === 'refusee')).toBe(true)
    expect((await a.get(`${base}?page=20`)).json<{ lignes: unknown[] }>().lignes).toEqual([])
  })

  it('refuse : page hors bornes ou non numérique, classe inconnue, paramètre inconnu (400) ; proposition inconnue ou conversation d\'un autre utilisateur (404)', async () => {
    const { a, id } = await grande()
    const base = `/chat/conversations/${id}/propositions/PRO-1/lignes`
    for (const q of ['?page=0', '?page=21', '?page=-1', '?page=abc', '?page=1.5', '?issue=inconnue', '?extra=1']) {
      expect((await a.get(`${base}${q}`)).statusCode, q).toBe(400)
    }
    expect((await a.get(`/chat/conversations/${id}/propositions/PRO-9/lignes`)).statusCode).toBe(404)
    expect((await a.get(base, 'autre')).statusCode).toBe(404)
    expect((await a.get(base, 'arch')).statusCode).toBe(200)
    expect((await a.get(`/chat/conversations/CNV-xx/propositions/PRO-1/lignes`)).statusCode).toBe(400)
    expect((await a.serveur.inject({ method: 'GET', url: base })).statusCode).toBe(401)
  })
})
