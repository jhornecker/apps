import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, construireContexte, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L2, F04 : une valeur inconnue n'est ni devinée ni ignorée. Le code pose la question, retient le choix de l'utilisateur et l'applique.
// Adaptateurs en mémoire, assistant factice scripté, données fictives.

const proposer = (entree: unknown): TourScripte => ({ appels: [{ nom: 'proposer_modification', entree }] })
const portefeuille = (valeur: string, objet = 'INI-001') => proposer({ objet, changements: [{ champ: 'portefeuille', valeur }] })

const PARAMETRAGE = {
  portefeuilles: [{ code: 'finance', libelle: 'Finance' }, { code: 'socle', libelle: 'Socle technique' }, { code: 'data', libelle: 'Data' }],
  origines: ['metier', 'architecture'],
}

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand', options: { ecrivain?: boolean; extensions?: readonly string[] } = {}) => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const diagnostics: Record<string, unknown>[] = []
  const deps = {
    ...m.deps, ...(options.extensions === undefined ? {} : { extensions: options.extensions }), portefeuilles, ...(options.ecrivain === false ? {} : { ecrivainPortefeuilles: portefeuilles }), assistant, conversationnel: assistant, conversations,
    aleatoire: new AleatoireFixe(), diagnostic: (e: Record<string, unknown>) => { diagnostics.push(e) },
  }
  return { m, assistant, conversations, portefeuilles, diagnostics, cas: composerUseCases(deps as never), utilisateur: id }
}
type Env = ReturnType<typeof demarrer>

type Retour = { ok: boolean; erreur?: Record<string, unknown>; donnee?: Record<string, unknown> }

/** Joue un message (avec ou sans réponse cliquée) et rend la conversation stockée, le dernier retour d'outil, les événements et le résultat de l'envoi. */
const jouer = async (e: Env, texte: string, conv?: string, reponse?: unknown) => {
  const creee = conv === undefined ? await e.cas.creerConversation() : undefined
  const id = conv ?? (creee?.ok === true ? creee.valeur.id : '')
  const pret = await e.cas.envoyerMessage({ conversation: id, texte, ...(reponse === undefined ? {} : { reponse: reponse as never }) })
  const evenements: string[] = []
  if (pret.ok) await pret.valeur.executer((ev) => evenements.push(ev.type))
  const stocke = await e.conversations.lire(e.utilisateur, id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour: Retour = outils?.role === 'outils' ? JSON.parse(outils.resultats[0]?.contenu ?? '{}') : { ok: false }
  return { id, stocke, retour, evenements, pret }
}

const initiative = (surcharge: object = {}) => objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'finance', origine: 'metier', ...surcharge })
const lire = async (e: Env, id: string) => { const l = await e.m.depot.lire(id as ObjetId); return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {} }

describe('une valeur inconnue ouvre une question posée par le code (RG-COR-02, 03)', () => {
  it('portefeuille « Digital » inconnu, architecte : bloc correspondance, aucune proposition, tour arrêté, rien d\'écrit', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital')])
    await e.m.poser(initiative())
    const avant = JSON.stringify(await lire(e, 'INI-001'))
    const r = await jouer(e, 'Mets INI-001 dans le portefeuille Digital')
    expect(r.stocke?.propositions).toHaveLength(0)
    expect(r.evenements).toContain('correspondance')
    expect(r.evenements).not.toContain('proposition')
    expect(e.assistant.demandesTours).toHaveLength(1)
    expect(r.stocke?.correspondances).toEqual([expect.objectContaining({
      id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', proche: null, occurrences: 1, statut: 'en_attente', choix: null,
      objet: { type: 'initiative', id: 'INI-001', titre: expect.any(String) },
      existantes: [{ code: 'data', nombre: 0 }, { code: 'finance', nombre: 1 }, { code: 'socle', nombre: 0 }], creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' },
    })])
    const dernier = r.stocke?.messages.filter((m) => m.role === 'assistant').at(-1)
    expect(dernier?.role === 'assistant' && dernier.blocs).toEqual([{ type: 'correspondance', correspondance: 'COR-1' }])
    expect(JSON.stringify(await lire(e, 'INI-001'))).toBe(avant)
    // Le modèle ne reçoit que le numéro de la question : ni les valeurs existantes, ni un choix.
    expect(r.retour).toMatchObject({ ok: true, donnee: { question_posee: 'COR-1', champ: 'portefeuille' } })
    expect(JSON.stringify(r.retour)).not.toContain('socle')
    expect(JSON.stringify(r.retour)).not.toContain('digital')
  })

  it('porteur : la création n\'est pas offerte (non_autorise), seules les valeurs existantes', async () => {
    const e = demarrer(['porteur'], [portefeuille('Digital')], 'm.martin')
    await e.m.poser(initiative({ porteur: 'm.martin' }))
    const r = await jouer(e, 'Mets INI-001 dans Digital')
    expect(r.stocke?.correspondances[0]).toMatchObject({ famille: 'parametrable', creation: { possible: false, raison: 'non_autorise', code: null, libelle: null }, existantes: [{ code: 'data', nombre: 0 }, { code: 'finance', nombre: 1 }, { code: 'socle', nombre: 0 }] })
  })

  it('sans écrivain de paramétrage : parametrage_non_modifiable', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital')], 'a.durand', { ecrivain: false })
    await e.m.poser(initiative())
    const r = await jouer(e, 'Digital')
    expect(r.stocke?.correspondances[0]?.creation).toMatchObject({ possible: false, raison: 'parametrage_non_modifiable' })
  })

  it('origine inconnue : sans_commande, seul le choix d\'une origine existante est offert', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'origine', valeur: 'Comité de direction' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Origine : comité de direction')
    expect(r.stocke?.correspondances[0]).toMatchObject({ champ: 'origine', parametre: 'origines', creation: { possible: false, raison: 'sans_commande' }, existantes: [{ code: 'architecture', nombre: 0 }, { code: 'metier', nombre: 1 }] })
  })

  it('criticité « très haute » (liste fixe) : la plus proche est proposée, rien n\'est appliqué ni retenu', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'APP-001', changements: [{ champ: 'criticite', valeur: 'très haute' }] })])
    await e.m.poser(objets.application())
    const r = await jouer(e, 'APP-001 est très critique')
    expect(r.stocke?.propositions).toHaveLength(0)
    expect(r.stocke?.correspondances[0]).toMatchObject({ type: 'application', champ: 'criticite', famille: 'fixe', parametre: null, proche: 'haute', existantes: [{ code: 'haute', nombre: null }, { code: 'basse', nombre: null }, { code: 'moyenne', nombre: null }], creation: null, statut: 'en_attente', choix: null })
    expect((await lire(e, 'APP-001'))['criticite']).toBe('haute')
  })

  it('statut inconnu : parmi les transitions atteignables seulement', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'statut', valeur: 'en pause' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Mets INI-001 en pause')
    const c = r.stocke?.correspondances[0]
    expect(c).toMatchObject({ champ: 'statut', famille: 'fixe', creation: null })
    expect(c?.existantes.length).toBeGreaterThan(0)
    expect(c?.existantes.map((x) => x.code)).not.toContain('en_instruction')
    expect(c?.existantes.map((x) => x.code)).toContain('en_arbitrage')
  })

  it('une nouvelle question remplace l\'ancienne, qui n\'est plus offerte', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Paie')])
    await e.m.poser(initiative())
    const a = await jouer(e, 'Digital')
    const b = await jouer(e, 'plutôt Paie', a.id)
    expect(b.stocke?.correspondances.map((c) => [c.id, c.brut, c.statut])).toEqual([['COR-1', 'Digital', 'remplacee'], ['COR-2', 'Paie', 'en_attente']])
  })

  it('la 51e question de la conversation est refusée (trop_de_correspondances)', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital')])
    await e.m.poser(initiative())
    const c = await e.conversations.creer('a.durand', '2026-12-08T10:00:00.000Z')
    const pleine = Array.from({ length: 50 }, (_, i) => ({
      id: `COR-${String(i + 1)}`, type: 'initiative' as const, champ: 'portefeuille', brut: `v${String(i)}`, famille: 'parametrable' as const, parametre: 'portefeuilles' as const, objet: { type: 'initiative' as const, id: null, titre: null }, proche: null,
      existantes: [], creation: null, occurrences: 1, statut: 'refusee' as const, choix: { genre: 'aucune' as const }, creeLe: '2026-12-08T10:00:00.000Z',
    }))
    await e.conversations.ecrire({ ...c, correspondances: pleine })
    const r = await jouer(e, 'Digital', c.id)
    expect(r.retour.erreur?.['code']).toBe('trop_de_correspondances')
    expect(r.stocke?.correspondances).toHaveLength(50)
  })
})

describe('valeurs existantes : nombre d\'initiatives visibles, tri, valeur proche, objet visé (F04, audit)', () => {
  it('le nombre compte les initiatives par portefeuille, tous statuts ; une liste fixe et un autre type : nul', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital')])
    await e.m.poser(initiative(), initiative({ id: 'INI-002' }), initiative({ id: 'INI-003', portefeuille: 'socle', statut: 'abandonnee' }), initiative({ id: 'INI-004', portefeuille: null }))
    const r = await jouer(e, 'Mets INI-001 dans Digital')
    expect(r.stocke?.correspondances[0]?.existantes).toEqual([{ code: 'data', nombre: 0 }, { code: 'finance', nombre: 2 }, { code: 'socle', nombre: 1 }])
    expect(r.stocke?.correspondances[0]?.objet).toEqual({ type: 'initiative', id: 'INI-001', titre: expect.any(String) })
    const f = demarrer(['architecte'], [proposer({ objet: 'APP-001', changements: [{ champ: 'criticite', valeur: 'très haute' }] })])
    await f.m.poser(objets.application())
    const r2 = await jouer(f, 'APP-001 est très critique')
    expect(r2.stocke?.correspondances[0]?.existantes.every((x) => x.nombre === null)).toBe(true)
    expect(r2.stocke?.correspondances[0]?.objet).toMatchObject({ type: 'application', id: 'APP-001' })
  })

  it('le nombre ne dit rien d\'un objet masqué : un objet d\'extension inactive n\'ouvre aucune question et n\'est jamais cité', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'ADR-001', changements: [{ champ: 'statut', valeur: 'perdu' }] })], 'a.durand', { extensions: ['budget'] })
    await e.m.poser(objets.adr())
    const r = await jouer(e, 'ADR-001 est perdu')
    expect(r.stocke?.correspondances).toHaveLength(0)
    expect(r.retour.erreur?.['code']).toBe('objet_introuvable')
    expect(JSON.stringify(r.stocke)).not.toContain('Choix du SaaS')
  })

  it('valeur proche d\'une liste paramétrable : lexicale, en tête, toujours dans la liste rendue ; « oui » tapé sans effet', async () => {
    const e = demarrer(['architecte'], [portefeuille('Technique')])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Mets INI-001 dans technique')
    const c = r.stocke?.correspondances[0]
    expect(c).toMatchObject({ brut: 'Technique', proche: 'socle' })
    expect(c?.existantes[0]).toMatchObject({ code: 'socle' })
    const oui = await jouer(e, 'oui', r.id)
    expect(oui.stocke?.correspondances[0]).toMatchObject({ statut: 'en_attente', choix: null })
  })

  it('rien de lexical : aucune valeur proche (« Infra » ne donne pas « Socle technique »)', async () => {
    const e = demarrer(['architecte'], [portefeuille('Infra')])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Mets INI-001 dans Infra')
    expect(r.stocke?.correspondances[0]).toMatchObject({ proche: null })
  })
})

describe('écriture voisine : rapprochée sans question, dite sur la carte (RG-COR-07)', () => {
  it('« Finances » → finance, note « lu comme » sur la ligne ; « Socle technique » exact : sans note', async () => {
    const e = demarrer(['architecte'], [portefeuille('Finances', 'INI-001'), portefeuille('Socle technique', 'INI-002')])
    await e.m.poser(initiative({ portefeuille: 'data' }), initiative({ id: 'INI-002', portefeuille: 'data' }))
    const a = await jouer(e, 'portefeuille finances')
    expect(a.stocke?.correspondances).toHaveLength(0)
    expect(a.stocke?.propositions[0]?.modification).toMatchObject({
      changements: [{ champ: 'portefeuille', valeur: 'finance' }], infos: [],
      lignes: [{ champ: 'portefeuille', note: { code: 'lu_comme', parametres: { brut: 'Finances', code: 'finance' } } }],
    })
    const b = await jouer(e, 'et INI-002 dans le socle', a.id)
    expect(b.stocke?.propositions[1]?.modification?.infos).toEqual([])
    expect(b.stocke?.propositions[1]?.modification?.lignes[0]?.note).toBeNull()
  })
})

describe('la réponse est retenue par le code, jamais par le modèle (RG-COR-04)', () => {
  const ouvrir = async (e: Env) => {
    await e.m.poser(initiative())
    return jouer(e, 'Mets INI-001 dans Digital')
  }

  it('clic « créer » : retenue, le rappel avec « Digital » donne la carte avec le préalable et les infos ; rien n\'est écrit', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const q = await ouvrir(e)
    const avant = JSON.stringify(await lire(e, 'INI-001'))
    const r = await jouer(e, 'Créer le portefeuille « Digital »', q.id, { correspondance: 'COR-1', choix: { genre: 'creer' } })
    expect(r.stocke?.correspondances[0]).toMatchObject({ statut: 'retenue', choix: { genre: 'creer' } })
    expect(r.stocke?.messages.filter((m) => m.role === 'utilisateur').at(-1)).toMatchObject({ texte: 'Créer le portefeuille « Digital »' })
    const p = r.stocke?.propositions[0]
    expect(p).toMatchObject({
      statut: 'en_attente', prealables: [{ genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }],
      modification: { changements: [{ champ: 'portefeuille', valeur: 'digital' }] },
    })
    expect(p?.modification?.infos.map((i) => i.code)).toEqual(['portefeuille_a_completer'])
    expect(p?.modification?.lignes[0]?.note).toEqual({ code: 'nouveau_portefeuille', parametres: { code: 'digital', libelle: 'Digital' } })
    expect(r.retour).toMatchObject({ ok: true, donnee: { valeurs_creees: ['Digital'] } })
    expect(JSON.stringify(r.retour)).not.toContain(p?.jeton ?? 'x')
    expect(JSON.stringify(await lire(e, 'INI-001'))).toBe(avant)
    expect((await e.portefeuilles.lire()).parametrage.portefeuilles.map((x) => x.code)).not.toContain('digital')
    expect(e.diagnostics).toContainEqual({ evenement: 'chat_correspondance', famille: 'parametrable', statut: 'retenue', canal: 'bouton' })
    expect(JSON.stringify(e.diagnostics)).not.toContain('Digital')
  })

  it('réponse tapée « crée-le » : reconnue par le code, canal saisie ; le modèle reprend avec la valeur telle qu\'elle était dite', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const q = await ouvrir(e)
    const r = await jouer(e, 'crée-le', q.id)
    expect(r.stocke?.correspondances[0]).toMatchObject({ statut: 'retenue', choix: { genre: 'creer' } })
    expect(r.stocke?.propositions[0]?.prealables).toHaveLength(1)
    expect(e.diagnostics).toContainEqual({ evenement: 'chat_correspondance', famille: 'parametrable', statut: 'retenue', canal: 'saisie' })
  })

  it('« Socle technique » tapé : valeur existante retenue ; le rappel donne socle, sans préalable', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const q = await ouvrir(e)
    const r = await jouer(e, 'Socle technique', q.id)
    expect(r.stocke?.correspondances[0]).toMatchObject({ statut: 'retenue', choix: { genre: 'existante', code: 'socle' } })
    expect(r.stocke?.propositions[0]).toMatchObject({ prealables: [], modification: { changements: [{ champ: 'portefeuille', valeur: 'socle' }], infos: [], lignes: [{ champ: 'portefeuille', note: { code: 'lu_comme_choix', parametres: { brut: 'Digital', code: 'socle' } } }] } })
  })

  it('« mets-le plutôt dans Data » : non reconnu, le message part au modèle, la question reste posée ; Data est une valeur connue', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Data')])
    const q = await ouvrir(e)
    const r = await jouer(e, 'mets-le plutôt dans Data', q.id)
    expect(r.stocke?.correspondances[0]).toMatchObject({ statut: 'en_attente', choix: null })
    expect(r.stocke?.propositions[0]?.modification?.changements).toEqual([{ champ: 'portefeuille', valeur: 'data' }])
  })

  it('« oui » tapé sur une question de liste fixe : la valeur proche est retenue, le oui ne confirme aucune proposition', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'APP-001', changements: [{ champ: 'criticite', valeur: 'très haute' }] }), proposer({ objet: 'APP-001', changements: [{ champ: 'criticite', valeur: 'très haute' }] })])
    await e.m.poser(objets.application({ criticite: 'basse' }))
    const q = await jouer(e, 'APP-001 très critique')
    const r = await jouer(e, 'oui', q.id)
    expect(r.stocke?.correspondances[0]).toMatchObject({ statut: 'retenue', choix: { genre: 'existante', code: 'haute' } })
    expect(r.stocke?.propositions[0]).toMatchObject({ statut: 'en_attente', modification: { changements: [{ champ: 'criticite', valeur: 'haute' }] } })
    expect((await lire(e, 'APP-001'))['criticite']).toBe('basse')
  })

  it('« ne rien changer » sur le seul changement : rien_a_modifier ; sur un changement parmi deux : l\'autre seul, info valeur_ecartee', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const q = await ouvrir(e)
    const seul = await jouer(e, 'Ne rien changer', q.id, { correspondance: 'COR-1', choix: { genre: 'aucune' } })
    expect(seul.stocke?.correspondances[0]).toMatchObject({ statut: 'refusee', choix: { genre: 'aucune' } })
    expect(seul.retour.erreur?.['code']).toBe('rien_a_modifier')
    expect(seul.stocke?.propositions).toHaveLength(0)

    const f = demarrer(['architecte'], [
      proposer({ objet: 'INI-001', changements: [{ champ: 'portefeuille', valeur: 'Digital' }, { champ: 'priorite', valeur: 'p1' }] }),
      proposer({ objet: 'INI-001', changements: [{ champ: 'portefeuille', valeur: 'Digital' }, { champ: 'priorite', valeur: 'p1' }] }),
    ])
    await f.m.poser(initiative())
    const q2 = await jouer(f, 'Digital et P1')
    const deux = await jouer(f, 'aucune', q2.id)
    expect(deux.stocke?.propositions[0]?.modification).toMatchObject({
      changements: [{ champ: 'priorite', valeur: 'p1' }], infos: [{ code: 'valeur_ecartee', parametres: { champ: 'portefeuille', brut: 'Digital' } }],
    })
  })

  it('le choix retenu vaut pour toute proposition suivante de la conversation sur la même valeur (écriture comparable)', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('digital', 'INI-001'), portefeuille('DIGITAL', 'INI-002')])
    await e.m.poser(initiative(), initiative({ id: 'INI-002' }))
    const q = await ouvrir(e)
    await jouer(e, 'crée-le', q.id)
    const suite = await jouer(e, 'et INI-002 aussi', q.id)
    expect(suite.stocke?.correspondances).toHaveLength(1)
    expect(suite.stocke?.propositions.at(-1)).toMatchObject({ statut: 'en_attente', prealables: [{ code: 'digital' }] })
  })

  it('réponse refusée avant le flux : correspondance inconnue, déjà retenue, code hors liste, création non offerte (même forgée)', async () => {
    const e = demarrer(['porteur'], [portefeuille('Digital')], 'm.martin')
    await e.m.poser(initiative({ porteur: 'm.martin' }))
    const q = await jouer(e, 'Digital')
    const essais = [
      { correspondance: 'COR-9', choix: { genre: 'aucune' } },
      { correspondance: 'COR-1', choix: { genre: 'existante', code: 'rh' } },
      { correspondance: 'COR-1', choix: { genre: 'creer' } },
    ]
    for (const reponse of essais) {
      const pret = await e.cas.envoyerMessage({ conversation: q.id, texte: 'x', reponse: reponse as never })
      expect(pret, JSON.stringify(reponse)).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'reponse', detail: 'correspondance_invalide' } })
    }
    const stocke = await e.conversations.lire('m.martin', q.id)
    expect(stocke?.correspondances[0]).toMatchObject({ statut: 'en_attente' })
    expect(stocke?.messages.filter((m) => m.role === 'utilisateur')).toHaveLength(1)
    // Une réponse valide est retenue une fois ; la même réponse rejouée est refusée.
    const bonne = { correspondance: 'COR-1', choix: { genre: 'existante', code: 'socle' } }
    const acceptee = await e.cas.envoyerMessage({ conversation: q.id, texte: 'Socle technique', reponse: bonne as never })
    expect(acceptee.ok).toBe(true)
    if (acceptee.ok) await acceptee.valeur.executer(() => undefined)
    expect(await e.cas.envoyerMessage({ conversation: q.id, texte: 'Socle technique', reponse: bonne as never })).toMatchObject({ ok: false, erreur: { detail: 'correspondance_invalide' } })
  })
})

describe('le bloc contexte résume les correspondances, jamais les valeurs existantes (RG-COR, sécurité)', () => {
  it('brut cité et choix ; pas de liste d\'existantes ; le résumé tient dans le budget', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital')])
    await e.m.poser(initiative())
    const q = await jouer(e, 'Digital')
    const c = await e.conversations.lire('a.durand', q.id)
    if (c === undefined) throw new Error('conversation absente')
    const retenue = { ...c, correspondances: c.correspondances.map((x) => ({ ...x, statut: 'retenue' as const, choix: { genre: 'creer' as const } })) }
    const ctx = construireContexte({ conversation: retenue, date: '2026-12-08', roles: ['architecte'], outilsCaracteres: 0 })
    const bloc = ctx.donnees.find((d) => d.nom === 'contexte')?.contenu ?? ''
    expect(bloc).toContain('"Digital" (initiative, portefeuille) : créer la valeur "Digital" (code digital)')
    expect(bloc).not.toContain('socle')
    expect(bloc).not.toContain('finance')
    expect(construireContexte({ conversation: { ...c, correspondances: [] }, date: '2026-12-08', roles: ['architecte'], outilsCaracteres: 0 }).donnees[0]?.contenu).not.toContain('Valeurs que Cadre ne connaissait pas')
  })
})
