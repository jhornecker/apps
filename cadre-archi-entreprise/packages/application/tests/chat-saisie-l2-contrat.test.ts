import { Conversation, CorrespondanceValeur, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AleatoireFixe, AssistantFactice, composerUseCases, creationOfferte, DepotConversationsMemoire, LIMITES_CHAT, nouvelleCorrespondance, plusProche, rapprocher, ReponseCorrespondance,
  reponseTapee, resoudreValeur, resumeCorrespondances, retenirReponse, vueProposition,
} from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L2, commit de contrat : schémas, vue, bouchons. Le comportement complet (RG-COR, RG-CRE) est testé par les branches back et front.

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const JETON = 'a'.repeat(48)
const base = { id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'Essai', creeLe: T, modifieLe: T, enCours: null, messages: [], fichiers: [] }
const conversation = Conversation.parse(base)
const correspondance = CorrespondanceValeur.parse({
  id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', proche: null, existantes: ['finance'],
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
    const v = vueProposition(creation)
    expect(v.modifiable).toBe(false)
    expect(v.jeton).toBe(JETON)
    expect(v.creation).toEqual({ objets: [carte], bilan: [] })
    expect(v.prealables).toHaveLength(1)
    expect(JSON.stringify(v)).not.toContain('complements')
    expect(vueProposition({ ...creation, statut: 'executee' }).jeton).toBeNull()
  })
  it('une création d\'avant L2 (sans carte) reste modifiable', () => {
    const v = vueProposition(Proposition.parse(brute))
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

describe('correspondance.ts : schéma et bouchons (corps au back)', () => {
  it('ReponseCorrespondance : stricte, COR-n et un choix', () => {
    expect(ReponseCorrespondance.safeParse({ correspondance: 'COR-1', choix: { genre: 'creer' } }).success).toBe(true)
    expect(ReponseCorrespondance.safeParse({ correspondance: 'x', choix: { genre: 'creer' } }).success).toBe(false)
    expect(ReponseCorrespondance.safeParse({ correspondance: 'COR-1', choix: { genre: 'creer' }, extra: 1 }).success).toBe(false)
  })
  it('les bouchons ne rapprochent ni ne devinent rien', () => {
    expect(rapprocher('finances', [{ code: 'finance', noms: ['Finance'] }])).toBeUndefined()
    expect(plusProche('très haute', [{ code: 'haute', noms: ['Haute'] }])).toBeNull()
    expect(reponseTapee('crée-le', conversation, (_c, code) => code)).toBeUndefined()
    expect(resoudreValeur(conversation, { type: 'initiative', champ: 'portefeuille', brut: 'Digital' })).toBeUndefined()
    expect(resumeCorrespondances(conversation)).toBeNull()
  })
  it('retenirReponse : non implémenté au contrat', () => {
    expect(retenirReponse(correspondance, { genre: 'creer' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'non_implemente' } })
  })
  it('nouvelleCorrespondance rend une correspondance valide, en attente, une occurrence', () => {
    const entree = { type: correspondance.type, champ: correspondance.champ, brut: correspondance.brut, famille: correspondance.famille, parametre: correspondance.parametre, proche: null, existantes: correspondance.existantes, creation: correspondance.creation }
    const n = nouvelleCorrespondance(entree, conversation, T)
    expect(CorrespondanceValeur.safeParse(n).success).toBe(true)
    expect(n).toMatchObject({ statut: 'en_attente', occurrences: 1, choix: null })
  })
  it('creationOfferte : valeur de la forme attendue (jamais offerte au contrat)', () => {
    const m = monde(['architecte'])
    const offerte = creationOfferte(m.deps, { id: 'a.durand', roles: ['architecte'] }, 'portefeuilles', 'Digital', new Set())
    expect(offerte).toMatchObject({ possible: false })
    expect(CorrespondanceValeur.shape.creation.safeParse(offerte).success).toBe(true)
  })
})
