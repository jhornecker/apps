import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L2, F05 : « oui » sur une création alignée : préalables, création, compléments par leurs commandes, avec la trace de la saisie.

const creer = (...objetsProposes: object[]): TourScripte => ({ appels: [{ nom: 'proposer_creation', entree: { objets: objetsProposes } }] })
const INI = { cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'socle', priorite: 'haute', demarrage: '2027 T2' } }

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand') => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'socle', libelle: 'Socle technique' }], origines: ['metier'] })
  const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { m, conversations, portefeuilles, cas: composerUseCases(deps as never), utilisateur: id }
}
type Env = ReturnType<typeof demarrer>

const envoyer = async (e: Env, conv: string, texte: string, reponse?: unknown) => {
  const pret = await e.cas.envoyerMessage({ conversation: conv, texte, ...(reponse === undefined ? {} : { reponse: reponse as never }) })
  if (pret.ok) await pret.valeur.executer(() => undefined)
}
const proposer = async (e: Env) => {
  const c = await e.cas.creerConversation()
  const conversation = c.ok ? c.valeur.id : ''
  await envoyer(e, conversation, 'Crée une initiative')
  const stocke = await e.conversations.lire(e.utilisateur, conversation)
  return { conversation, proposition: stocke?.propositions.at(-1) }
}
const confirmer = (e: Env, conversation: string, p: { id: string; jeton: string } | undefined) => e.cas.confirmerProposition({ conversation, proposition: p?.id ?? '', jeton: p?.jeton ?? '' })

describe('confirmer une création avec compléments (RG-CRE-03, 08)', () => {
  it('création puis definirPriorite et definirDemarrage : même repère, bilan par commande, valeurs posées', async () => {
    const e = demarrer(['architecte'], [creer(INI)])
    const { conversation, proposition } = await proposer(e)
    expect(proposition?.creation?.complements[0]?.changements.map((c) => c.champ).sort()).toEqual(['demarrage', 'priorite'])
    const r = await confirmer(e, conversation, proposition)
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    if (!r.ok) return
    expect(r.valeur.creation?.bilan.map((b) => [b.commande, b.statut])).toEqual([['definirDemarrage', 'appliquee'], ['definirPriorite', 'appliquee']])
    const id = r.valeur.resultat[0]?.id as ObjetId
    const lu = await e.m.depot.lire(id)
    expect(lu.ok && lu.valeur).toMatchObject({ priorite: 'p1', demarrage: '2027-T2', portefeuille: 'socle', tags: ['chat-ia'], statut: 'brouillon' })
    // Chaque écriture après la création porte le canal et le même repère <conversation>.<PRO-n>.
    const notes = (await e.m.depot.versions(id)).map((v) => v.note)
    expect(notes.length).toBeGreaterThanOrEqual(3)
    for (const n of notes) expect(n).toMatchObject({ canal: 'assistant', saisie: `${conversation}.PRO-1` })
    expect(notes.map((n) => n?.action)).toEqual(expect.arrayContaining(['definirPriorite', 'definirDemarrage']))
  })

  it('création sans complément : une version qui porte le canal ; le bilan est vide', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'enjeu', champs: { titre: 'Expérience client' } })])
    const { conversation, proposition } = await proposer(e)
    const r = await confirmer(e, conversation, proposition)
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee', creation: { bilan: [] } } })
    const id = (r.ok ? r.valeur.resultat[0]?.id : '') as ObjetId
    expect((await e.m.depot.versions(id)).at(-1)?.note).toMatchObject({ canal: 'assistant', saisie: `${conversation}.PRO-1` })
  })

  it('complément refusé par sa commande : échec, l\'objet créé reste et est dit, le bilan montre l\'étape appliquée puis l\'échec', async () => {
    const e = demarrer(['architecte'], [creer(INI)])
    const { conversation, proposition } = await proposer(e)
    // Une valeur que la commande de priorité refuse (rien de ce que le code produit, mais la commande fait foi à la confirmation).
    const stocke = await e.conversations.lire('a.durand', conversation)
    if (stocke === undefined || proposition?.creation == null) throw new Error('proposition absente')
    const complements = proposition.creation.complements.map((c) => ({ ...c, changements: c.changements.map((x) => (x.champ === 'priorite' ? { ...x, valeur: 'p9' } : x)) }))
    await e.conversations.ecrire({ ...stocke, propositions: [{ ...proposition, creation: { ...proposition.creation, complements } }] })
    const r = await confirmer(e, conversation, proposition)
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { cle: 'o1' } } })
    if (!r.ok) return
    expect(r.valeur.resultat).toHaveLength(1)
    expect(r.valeur.creation?.bilan.map((b) => [b.commande, b.statut])).toEqual([['definirDemarrage', 'appliquee'], ['definirPriorite', 'echec']])
    expect(await e.m.depot.lister('initiative')).toHaveLength(1)
  })
})

describe('préalable puis création (RG-PRE)', () => {
  it('portefeuille créé avant l\'initiative, bilan creerPortefeuille puis compléments', async () => {
    const creation = creer({ ...INI, champs: { ...INI.champs, portefeuille: 'Digital' } })
    const e = demarrer(['architecte'], [creation, creation])
    await e.m.poser(objets.initiative({ id: 'INI-009', titre: 'Autre' }))
    const c = await e.cas.creerConversation()
    const conversation = c.ok ? c.valeur.id : ''
    await envoyer(e, conversation, 'Crée une initiative dans Digital')
    await envoyer(e, conversation, 'Créer Digital', { correspondance: 'COR-1', choix: { genre: 'creer' } })
    const proposition = (await e.conversations.lire('a.durand', conversation))?.propositions.at(-1)
    expect(proposition?.prealables).toHaveLength(1)
    const r = await confirmer(e, conversation, proposition)
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    if (!r.ok) return
    expect(r.valeur.creation?.bilan.map((b) => [b.commande, b.statut])).toEqual([['creerPortefeuille', 'appliquee'], ['definirDemarrage', 'appliquee'], ['definirPriorite', 'appliquee']])
    expect((await e.portefeuilles.lire()).parametrage.portefeuilles.map((x) => x.code)).toContain('digital')
    const lu = await e.m.depot.lire(r.valeur.resultat[0]?.id as ObjetId)
    expect(lu.ok && lu.valeur).toMatchObject({ portefeuille: 'digital' })
  })

  it('code pris entre-temps : échec du préalable, aucun objet créé', async () => {
    const creation = creer({ ...INI, champs: { ...INI.champs, portefeuille: 'Digital' } })
    const e = demarrer(['architecte'], [creation, creation])
    const c = await e.cas.creerConversation()
    const conversation = c.ok ? c.valeur.id : ''
    await envoyer(e, conversation, 'Crée une initiative dans Digital')
    await envoyer(e, conversation, 'Créer Digital', { correspondance: 'COR-1', choix: { genre: 'creer' } })
    const proposition = (await e.conversations.lire('a.durand', conversation))?.propositions.at(-1)
    await e.portefeuilles.ajouter({ code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: null })
    const r = await confirmer(e, conversation, proposition)
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'validation', detail: 'code_en_double' }, resultat: [] } })
    if (r.ok) expect(r.valeur.creation?.bilan.map((b) => [b.commande, b.statut])).toEqual([['creerPortefeuille', 'echec']])
    expect(await e.m.depot.lister('initiative')).toEqual([])
  })
})

describe('« oui » tapé et correction (RG-CRE-04)', () => {
  it('le mot « oui » confirme la création, reconnu par le code ; le modèle n\'est pas rappelé', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'enjeu', champs: { titre: 'Expérience client' } })])
    const { conversation } = await proposer(e)
    await envoyer(e, conversation, 'oui')
    expect(await e.m.depot.lister('enjeu')).toHaveLength(1)
    const stocke = await e.conversations.lire('a.durand', conversation)
    expect(stocke?.propositions[0]).toMatchObject({ statut: 'executee' })
  })
  it('modifierProposition refuse une création nouvelle (creation_non_modifiable)', async () => {
    const e = demarrer(['architecte'], [creer(INI)])
    const { conversation, proposition } = await proposer(e)
    expect(await e.cas.modifierProposition({ conversation, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '', modifications: [{ cle: 'o1', champs: { titre: 'x' } }] })).toMatchObject({ ok: false, erreur: { detail: 'creation_non_modifiable' } })
  })
})
