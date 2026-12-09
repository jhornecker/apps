import { CorrespondanceValeur, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, LIMITES_CHAT, ReponseCorrespondance, vueProposition } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L2, commit de contrat : schémas et vue. Le comportement (RG-COR, RG-CRE) est testé par `chat-correspondance.test.ts`, `chat-proposition-*.test.ts`.

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const JETON = 'a'.repeat(48)
const correspondance = CorrespondanceValeur.parse({
  id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: { type: 'initiative', id: null, titre: 'Portail' }, proche: null, existantes: [{ code: 'finance', nombre: 4 }],
  creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' }, occurrences: 1, statut: 'en_attente', choix: null, creeLe: T,
})
const objet = { cle: 'o1', type: 'nc', champs: { titre: 'T' }, liens: [], fichiers: [] }
const carte = { cle: 'o1', type: 'nc', titre: 'T', lignes: [], liens: [], alertes: [], infos: [] }
const brute = { id: 'PRO-1', jeton: JETON, creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: false, objets: [objet], synthese: [] }
const creation = Proposition.parse({ ...brute, creation: { objets: [carte], complements: [{ cle: 'o1', changements: [{ champ: 'priorite', valeur: 'p1' }] }] }, prealables: [{ genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }] })

describe('limites de L2', () => {
  it('50 correspondances par conversation, 100 valeurs existantes par question', () => {
    expect(LIMITES_CHAT.correspondancesConversation).toBe(50)
    expect(LIMITES_CHAT.valeursExistantes).toBe(100)
  })
})

describe('vue d\'une création proposée', () => {
  it('rend la carte sans les compléments, les préalables, ni les objets bruts ; non modifiable ; jeton tant qu\'en attente', () => {
    const v = vueProposition(creation, '2026-12-01T10:00:00.000Z')
    expect(v.modifiable).toBe(false)
    expect(v.jeton).toBe(JETON)
    expect(v.creation).toEqual({ objets: [carte], bilan: [] })
    expect(v.prealables).toHaveLength(1)
    expect(JSON.stringify(v)).not.toContain('complements')
    expect(vueProposition({ ...creation, statut: 'executee' }, '2026-12-01T10:00:00.000Z').jeton).toBeNull()
  })
  it('une création d\'avant L2 (sans carte) reste modifiable', () => {
    const v = vueProposition(Proposition.parse(brute), '2026-12-01T10:00:00.000Z')
    expect(v).toMatchObject({ modifiable: true, creation: null, prealables: [] })
  })
  it('lireConversation rend les correspondances et les propositions avec création', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const c = await conversations.creer('a.durand', T)
    await conversations.ecrire({ ...c, propositions: [creation], correspondances: [correspondance] })
    const lue = await cas.lireConversation({ id: c.id })
    expect(lue.ok && lue.valeur.correspondances).toEqual([correspondance])
    expect(lue.ok && lue.valeur.propositions[0]?.creation).toEqual({ objets: [carte], bilan: [] })
  })
  it('modifierProposition refuse une création nouvelle (creation_non_modifiable)', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const c = await conversations.creer('a.durand', T)
    await conversations.ecrire({ ...c, propositions: [{ ...creation, expireLe: '2099-01-01T00:00:00.000Z' }] })
    const r = await cas.modifierProposition({ conversation: c.id, proposition: 'PRO-1', jeton: JETON, modifications: [] })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'creation_non_modifiable' } })
  })
})

describe('correspondance.ts : schéma de la réponse', () => {
  it('ReponseCorrespondance : stricte, COR-n et un choix', () => {
    expect(ReponseCorrespondance.safeParse({ correspondance: 'COR-1', choix: { genre: 'creer' } }).success).toBe(true)
    expect(ReponseCorrespondance.safeParse({ correspondance: 'x', choix: { genre: 'creer' } }).success).toBe(false)
    expect(ReponseCorrespondance.safeParse({ correspondance: 'COR-1', choix: { genre: 'creer' }, extra: 1 }).success).toBe(false)
  })
})
