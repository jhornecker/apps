import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import type { ContextePageEntree } from '../src/chat/contexte-page.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L2, F05 : créer par consigne avec les mêmes règles que modifier. La page sert de défaut, les valeurs passent par le code, la carte
// montre alertes et informations calculées, rien n'est écrit avant le « oui ». Adaptateurs en mémoire, assistant factice scripté.

const creer = (...objetsProposes: object[]): TourScripte => ({ appels: [{ nom: 'proposer_creation', entree: { objets: objetsProposes } }] })
const PARAMETRAGE = { portefeuilles: [{ code: 'finance', libelle: 'Finance', plafondP1: 1 }, { code: 'socle', libelle: 'Socle technique' }], origines: ['metier'] }

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], options: { extensions?: readonly string[]; id?: string } = {}) => {
  const id = options.id ?? 'a.durand'
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const deps = {
    ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(),
    ...(options.extensions === undefined ? {} : { extensions: options.extensions }),
  }
  return { m, assistant, conversations, portefeuilles, cas: composerUseCases(deps as never), utilisateur: id }
}
type Env = ReturnType<typeof demarrer>

const jouer = async (e: Env, texte: string, contexte?: ContextePageEntree) => {
  const creee = await e.cas.creerConversation()
  const id = creee.ok ? creee.valeur.id : ''
  const pret = await e.cas.envoyerMessage({ conversation: id, texte, ...(contexte === undefined ? {} : { contexte }) })
  const evenements: string[] = []
  if (pret.ok) await pret.valeur.executer((ev) => evenements.push(ev.type))
  const stocke = await e.conversations.lire(e.utilisateur, id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour = outils?.role === 'outils' ? (JSON.parse(outils.resultats[0]?.contenu ?? '{}') as { ok: boolean; erreur?: Record<string, unknown>; donnee?: Record<string, unknown> }) : { ok: false }
  const vue = await e.cas.lireConversation({ id })
  return { id, stocke, retour, evenements, vue: vue.ok ? vue.valeur : undefined, proposition: stocke?.propositions.at(-1) }
}
const nombreObjets = async (e: Env) => (await e.m.depot.lister('nc')).length + (await e.m.depot.lister('initiative')).length + (await e.m.depot.lister('capacite')).length

const NC = { cle: 'o1', type: 'nc', champs: { titre: 'Clause manquante', regle: 'REG-SAAS-02', gravite: 'majeure', source: 'instruction' } }

describe('la page sert de défaut, jamais de remplaçant (RG-CRE-02)', () => {
  it('fiche INI-001 ouverte : « crée une NC » la rattache à l\'initiative ; info valeur_du_contexte ; lien montré ; rien d\'écrit', async () => {
    const e = demarrer(['architecte'], [creer(NC)])
    await e.m.poser(objets.initiative(), objets.regle())
    const r = await jouer(e, 'Crée une NC grave contre REG-SAAS-02, source revue', { page: 'fiche', objet: 'INI-001' })
    expect(r.retour.ok).toBe(true)
    const carte = r.proposition?.creation?.objets[0]
    expect(r.proposition?.objets[0]?.champs['concerne']).toBe('INI-001')
    expect(carte?.infos).toContainEqual({ code: 'valeur_du_contexte', parametres: { champ: 'concerne' } })
    expect(carte?.liens).toEqual(expect.arrayContaining([{ type: 'concerne', cible: 'INI-001', titre: 'Portail distributeur' }, { type: 'regle', cible: 'REG-SAAS-02', titre: 'Réversibilité SaaS' }]))
    expect(carte?.lignes.filter((l) => !l.derive).map((l) => l.champ)).toEqual(['titre', 'gravite', 'source'])
    expect(await e.m.depot.lister('nc')).toEqual([])
    expect(r.proposition).toMatchObject({ synthese: [], prealables: [], statut: 'en_attente' })
    // Le modèle ne reçoit jamais le jeton.
    expect(JSON.stringify(r.retour)).not.toContain(r.proposition?.jeton ?? 'x')
  })

  it('un objet nommé dans la phrase l\'emporte sur la fiche ouverte', async () => {
    const e = demarrer(['architecte'], [creer({ ...NC, champs: { ...NC.champs, concerne: 'APP-001' } })])
    await e.m.poser(objets.initiative(), objets.application(), objets.regle())
    const r = await jouer(e, 'Crée une NC sur APP-001', { page: 'fiche', objet: 'INI-001' })
    expect(r.proposition?.objets[0]?.champs['concerne']).toBe('APP-001')
    expect(r.proposition?.creation?.objets[0]?.infos.map((i) => i.code)).not.toContain('valeur_du_contexte')
  })

  it('liste d\'initiatives filtrée par portefeuille : la nouvelle initiative le reçoit', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution' } })])
    await e.m.poser(objets.initiative({ portefeuille: 'finance' }))
    const r = await jouer(e, 'Crée une initiative Refonte du portail', { page: 'liste', type: 'initiative', filtres: { portefeuille: 'finance' } })
    expect(r.proposition?.objets[0]?.champs['portefeuille']).toBe('finance')
    expect(r.proposition?.creation?.objets[0]?.infos).toContainEqual({ code: 'valeur_du_contexte', parametres: { champ: 'portefeuille' } })
  })

  it('page « autre » : aucun défaut', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution' } })])
    const r = await jouer(e, 'Crée une initiative', { page: 'autre' })
    expect(r.proposition?.objets[0]?.champs['portefeuille']).toBeUndefined()
  })
})

describe('les valeurs passent par le code, comme à la modification (RG-CRE-06)', () => {
  it('« Digital » inconnu : question de correspondance, aucune carte, rien d\'écrit ; création offerte à l\'architecte', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'Digital' } })])
    const r = await jouer(e, 'Crée une initiative dans Digital')
    expect(r.evenements).toContain('correspondance')
    expect(r.stocke?.propositions).toEqual([])
    expect(r.stocke?.correspondances[0]).toMatchObject({ type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', creation: { possible: true, code: 'digital' } })
    expect(await nombreObjets(e)).toBe(0)
  })

  it('« Socle technique » : traduit en `socle` sans question ; criticité inconnue d\'une application : question de liste fixe', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'Socle technique' } })])
    const ok = await jouer(e, 'Crée une initiative au socle')
    expect(ok.proposition?.objets[0]?.champs['portefeuille']).toBe('socle')
    const f = demarrer(['architecte'], [creer({ cle: 'o1', type: 'application', champs: { titre: 'CRM', nature: 'saas', hebergement: 'saas', criticite: 'vitale' } })])
    const q = await jouer(f, 'Crée une application vitale')
    expect(q.stocke?.propositions).toEqual([])
    expect(q.stocke?.correspondances[0]).toMatchObject({ type: 'application', champ: 'criticite', brut: 'vitale', famille: 'fixe' })
  })

  it('le choix retenu s\'applique au rappel : portefeuille créé offert comme préalable de la création', async () => {
    const creation = creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'Digital' } })
    const e = demarrer(['architecte'], [creation, creation])
    const q = await jouer(e, 'Crée une initiative dans Digital')
    const pret = await e.cas.envoyerMessage({ conversation: q.id, texte: 'Créer Digital', reponse: { correspondance: 'COR-1', choix: { genre: 'creer' } } as never })
    if (pret.ok) await pret.valeur.executer(() => undefined)
    const stocke = await e.conversations.lire('a.durand', q.id)
    const p = stocke?.propositions[0]
    expect(p?.prealables).toEqual([{ genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }])
    expect(p?.objets[0]?.champs['portefeuille']).toBe('digital')
    expect(p?.creation?.objets[0]?.infos.map((i) => i.code)).toContain('portefeuille_a_completer')
    expect(p?.creation?.objets[0]?.lignes.find((l) => l.champ === 'portefeuille')?.note).toEqual({ code: 'nouveau_portefeuille', parametres: { code: 'digital', libelle: 'Digital' } })
    expect((await e.portefeuilles.lire()).parametrage.portefeuilles.map((x) => x.code)).not.toContain('digital')
  })
})

describe('alertes de l\'écran (RG-CRE-05)', () => {
  it('titre déjà pris par un objet visible : alerte avec l\'identifiant du doublon, jamais bloquante', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Portail distributeur', categorie: 'evolution' } })])
    await e.m.poser(objets.initiative())
    const r = await jouer(e, 'Crée Portail distributeur')
    expect(r.proposition?.creation?.objets[0]?.alertes).toEqual([{ code: 'titre_existant_sans_portefeuille', parametres: { id: 'INI-001', statut: 'brouillon' } }])
    expect(r.proposition?.creation?.objets[0]?.infos.map((i) => i.code)).toContain('alerte_non_bloquante_creation')
    expect(r.proposition?.statut).toBe('en_attente')
  })

  it('titre pris par un objet que l\'utilisateur ne voit pas (extension inactive) : aucune alerte, aucun écho', async () => {
    const decision = creer({ cle: 'o1', type: 'decision', champs: { titre: 'Choix du SaaS', decideur: 'DSI' } })
    const sans = demarrer(['architecte'], [decision], { extensions: ['budget'] })
    await sans.m.poser(objets.adr())
    const r = await jouer(sans, 'Crée une décision Choix du SaaS')
    expect(r.proposition?.creation?.objets[0]?.alertes).toEqual([])
    expect(JSON.stringify(r.retour)).not.toContain('ADR-001')
    const avec = demarrer(['architecte'], [decision])
    await avec.m.poser(objets.adr())
    expect((await jouer(avec, 'Crée une décision Choix du SaaS')).proposition?.creation?.objets[0]?.alertes).toEqual([{ code: 'titre_existant_sans_portefeuille', parametres: { id: 'ADR-001', statut: 'brouillon' } }])
  })

  it('titre déjà pris par une initiative visible : l\'alerte dit son portefeuille (libellé) et son statut', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Data platform', categorie: 'evolution', portefeuille: 'finance' } })])
    await e.m.poser(objets.initiative({ id: 'INI-012', titre: 'Data platform', portefeuille: 'socle', statut: 'brouillon' }))
    const r = await jouer(e, 'Crée Data platform')
    expect(r.proposition?.creation?.objets[0]?.alertes).toEqual([{ code: 'titre_existant', parametres: { id: 'INI-012', statut: 'brouillon', portefeuille: 'Socle technique' } }])
  })

  it('lien vers un objet masqué : cible inconnue, aucun titre rendu', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte', categorie: 'evolution' }, liens: [{ type: 'touche', cible: 'APP-001', attributs: { nature: 'modifie' } }] })])
    const r = await jouer(e, 'Crée Refonte qui touche APP-001')
    expect(r.retour).toMatchObject({ ok: false, erreur: { code: 'cible_inconnue' } })
  })

  it('« P1 » : complément definirPriorite ; avec Budget, alerte de plafond ; sans Budget, aucune trace', async () => {
    const ini = { cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'finance', priorite: 'haute' } }
    const avec = demarrer(['architecte'], [creer(ini)], { extensions: ['architecture', 'budget'] })
    await avec.m.poser(objets.initiative({ id: 'INI-002', titre: 'Autre', portefeuille: 'finance', priorite: 'p1', statut: 'en_instruction' }))
    const r = await jouer(avec, 'Crée une initiative P1 en finance')
    expect(r.proposition?.objets[0]?.champs['priorite']).toBeUndefined()
    expect(r.proposition?.creation?.complements).toEqual([{ cle: 'o1', changements: [{ champ: 'priorite', valeur: 'p1' }] }])
    expect(r.proposition?.creation?.objets[0]?.lignes.map((l) => l.champ)).toContain('priorite')
    expect(r.proposition?.creation?.objets[0]?.alertes).toEqual([{ code: 'plafond_p1_depasse_creation', parametres: { portefeuille: 'finance', plafond: 1, nombre: 2 } }])
    // La vue rendue au client ne porte pas les compléments normalisés.
    expect(JSON.stringify(r.vue?.propositions[0])).not.toContain('complements')
    const sans = demarrer(['architecte'], [creer(ini)], { extensions: ['architecture'] })
    await sans.m.poser(objets.initiative({ id: 'INI-002', titre: 'Autre', portefeuille: 'finance', priorite: 'p1', statut: 'en_instruction' }))
    const s = await jouer(sans, 'Crée une initiative P1 en finance')
    expect(s.proposition?.creation?.objets[0]?.alertes).toEqual([])
    expect(JSON.stringify(s.proposition?.creation)).not.toContain('plafond_p1')
  })

  it('priorité sous le plafond : information plafond_p1_respecte, pas d\'alerte', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte', categorie: 'evolution', portefeuille: 'socle', priorite: 'p1' } })], { extensions: ['architecture', 'budget'] })
    const r = await jouer(e, 'P1 au socle')
    expect(r.proposition?.creation?.objets[0]?.alertes).toEqual([])
    expect(r.proposition?.creation?.objets[0]?.infos.map((i) => i.code)).toContain('plafond_p1_respecte')
  })

  it('enjeu : à valider, identifiant alloué à la création, lignes posées par le code dites en ligne dérivée', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'enjeu', champs: { titre: 'Expérience client' } })])
    const r = await jouer(e, 'Crée un enjeu')
    const carte = r.proposition?.creation?.objets[0]
    expect(carte?.infos.map((i) => i.code)).toEqual(expect.arrayContaining(['objet_a_valider', 'identifiant_a_la_creation']))
    expect(carte?.lignes.filter((l) => l.derive).map((l) => [l.champ, l.avant])).toEqual([['statut', { genre: 'vide' }]])
  })
})

describe('la carte de création dit ce que le code a lu et posé (audit L2)', () => {
  const INI = { cle: 'o1', type: 'initiative', champs: { titre: 'Passerelle objets connectés', categorie: 'evolution', portefeuille: 'Finances', priorite: 'p2' } }

  it('titre en première ligne ; porteur posé par la commande ; ni créateur ni étiquette ; note « lu comme » sur la ligne rapprochée', async () => {
    const e = demarrer(['architecte'], [creer(INI)])
    const r = await jouer(e, 'Crée Passerelle objets connectés en finances')
    const carte = r.proposition?.creation?.objets[0]
    expect(carte?.lignes.map((l) => l.champ)).toEqual(['titre', 'categorie', 'portefeuille', 'priorite', 'statut', 'porteur'])
    expect(carte?.lignes[0]).toMatchObject({ champ: 'titre', apres: { genre: 'texte', texte: 'Passerelle objets connectés' }, derive: false, note: null })
    expect(carte?.lignes.filter((l) => l.derive).map((l) => l.champ)).toEqual(['statut', 'porteur'])
    expect(carte?.lignes.find((l) => l.champ === 'portefeuille')?.note).toEqual({ code: 'lu_comme', parametres: { brut: 'Finances', code: 'finance' } })
    expect(carte?.infos.map((i) => i.code)).not.toContain('valeur_rapprochee')
  })

  it('un porteur dit par l\'utilisateur est une ligne demandée, pas une ligne posée', async () => {
    const e = demarrer(['architecte'], [creer({ ...INI, champs: { ...INI.champs, portefeuille: 'finance', porteur: 'Claire Martin' } })])
    const carte = (await jouer(e, 'Crée avec Claire Martin')).proposition?.creation?.objets[0]
    expect(carte?.lignes.filter((l) => l.derive).map((l) => l.champ)).toEqual(['statut'])
  })

  it('infos : identifiant à la création, « les autres champs restent vides » ; priorité P2 avec Budget : plafond de P1 non concerné', async () => {
    const e = demarrer(['architecte'], [creer({ ...INI, champs: { ...INI.champs, portefeuille: 'finance' } })], { extensions: ['architecture', 'budget'] })
    const infos = (await jouer(e, 'Crée en P2')).proposition?.creation?.objets[0]?.infos
    expect(infos).toEqual([{ code: 'plafond_p1_non_concerne', parametres: { priorite: 'P2' } }, { code: 'identifiant_a_la_creation', parametres: {} }, { code: 'autres_champs_vides', parametres: {} }])
    const sans = demarrer(['architecte'], [creer({ ...INI, champs: { ...INI.champs, portefeuille: 'finance' } })], { extensions: ['architecture'] })
    expect(JSON.stringify((await jouer(sans, 'Crée en P2')).proposition?.creation)).not.toContain('plafond_p1')
  })

  it('plafond dépassé : le code propre à la création, pas « après cette modification »', async () => {
    const e = demarrer(['architecte'], [creer({ ...INI, champs: { ...INI.champs, portefeuille: 'finance', priorite: 'p1' } })], { extensions: ['architecture', 'budget'] })
    await e.m.poser(objets.initiative({ id: 'INI-002', titre: 'Autre', portefeuille: 'finance', priorite: 'p1', statut: 'en_instruction' }))
    const carte = (await jouer(e, 'Crée en P1')).proposition?.creation?.objets[0]
    expect(carte?.alertes.map((a) => a.code)).toEqual(['plafond_p1_depasse_creation'])
    expect(carte?.infos.map((i) => i.code)).toEqual(['identifiant_a_la_creation', 'alerte_non_bloquante_creation', 'autres_champs_vides'])
  })
})

describe('droits et refus de la création (RG-CRE-07)', () => {
  it('porteur : une initiative oui, une règle non (aucune carte, refus journalisé)', async () => {
    const regle = demarrer(['porteur'], [creer({ cle: 'o1', type: 'regle', champs: { famille: 'saas', titre: 'R', niveau: 'standard_technique', force: 'obligatoire', verification: 'entretien', critere: 'x' } })], { id: 'm.martin' })
    const r = await jouer(regle, 'Crée une règle')
    expect(r.retour).toMatchObject({ ok: false, erreur: { code: 'non_autorise', detail: 'regle' } })
    expect(r.stocke?.propositions).toEqual([])
    const ini = demarrer(['porteur'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Mon initiative', categorie: 'evolution' } })], { id: 'm.martin' })
    expect((await jouer(ini, 'Crée une initiative')).proposition?.creation?.objets[0]?.type).toBe('initiative')
  })

  it('porteur : une priorité demandée en création est gardée en complément ; la commande refait son contrôle à la confirmation', async () => {
    const e = demarrer(['porteur'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Mon initiative', categorie: 'evolution', priorite: 'p1' } })], { id: 'm.martin' })
    const r = await jouer(e, 'Crée une initiative P1')
    expect(r.retour.ok).toBe(true)
    expect(r.proposition?.creation?.complements).toEqual([{ cle: 'o1', changements: [{ champ: 'priorite', valeur: 'p1' }] }])
  })

  it('parent de capacité de mauvais niveau et cycle de références : refusés comme avant', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'capacite', champs: { titre: 'C', niveau: 'capacite_metier', parent: 'CAP-01' } })])
    await e.m.poser(objets.capacite())
    expect((await jouer(e, 'Crée une capacité')).retour).toMatchObject({ ok: false, erreur: { code: 'parent_niveau' } })
    const f = demarrer(['architecte'], [creer({ cle: 'o1', type: 'capacite', champs: { titre: 'A', niveau: 'quartier', parent: '#o2' } }, { cle: 'o2', type: 'capacite', champs: { titre: 'B', niveau: 'quartier', parent: '#o1' } })])
    expect((await jouer(f, 'Deux capacités')).retour).toMatchObject({ ok: false })
  })

  it('fiche de capacité ouverte : la sous-capacité se range sous elle si le niveau le permet', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'capacite', champs: { titre: 'Distribution digitale', niveau: 'quartier' } })])
    await e.m.poser(objets.capacite())
    const r = await jouer(e, 'Ajoute une sous-capacité', { page: 'fiche', objet: 'CAP-01' })
    expect(r.proposition?.objets[0]?.champs['parent']).toBe('CAP-01')
    expect(await e.m.depot.lire('CAP-02' as ObjetId)).toMatchObject({ ok: false })
  })
})

describe('doublons à la création (rejeu du 15 décembre, point 10)', () => {
  const INI = { cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail distributeur', categorie: 'evolution', portefeuille: 'finance' }, liens: [{ type: 'touche', cible: 'APP-001', attributs: { nature: 'modifie' } }, { type: 'sert', cible: 'ENJ-02' }] }
  const poser = async (e: Env) => e.m.poser(objets.initiative({ liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }, { type: 'sert', cible: 'ENJ-02' }] }), objets.application(), objets.enjeu(), objets.regle())

  it('une initiative proche d\'une existante : l\'agent reçoit les métadonnées, aucune carte n\'est posée', async () => {
    const e = demarrer(['architecte'], [creer(INI)])
    await poser(e)
    const r = await jouer(e, 'Crée une initiative de refonte du portail')
    expect(r.retour.ok).toBe(true)
    expect(r.retour.donnee).toMatchObject({ statut: 'objets_proches', proches: [{ id: 'INI-001', type: 'initiative', titre: 'Portail distributeur', proximite: 'peu', score: 7, cle: 'o1' }] })
    expect(r.proposition).toBeUndefined()
  })

  it('avec doublonsVus : la carte est posée, comme avant', async () => {
    const e = demarrer(['architecte'], [{ appels: [{ nom: 'proposer_creation', entree: { objets: [INI], doublonsVus: true } }] }])
    await poser(e)
    const r = await jouer(e, 'Crée-la quand même')
    expect(r.retour.ok).toBe(true)
    expect(r.proposition?.statut).toBe('en_attente')
  })

  it('une initiative sans rapport n\'est pas gênée', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'initiative', champs: { titre: 'Migration messagerie', categorie: 'evolution' } })])
    await poser(e)
    const r = await jouer(e, 'Crée une initiative messagerie')
    expect(r.proposition?.statut).toBe('en_attente')
  })

  it('une application dont le titre partage deux mots avec une existante est signalée', async () => {
    const e = demarrer(['architecte'], [creer({ cle: 'o1', type: 'application', champs: { titre: 'Gestion des contrats d\'assurance', nature: 'saas', hebergement: 'saas', criticite: 'haute' } })])
    await poser(e)
    const r = await jouer(e, 'Crée une application de gestion des contrats d\'assurance')
    expect(r.retour.donnee).toMatchObject({ statut: 'objets_proches', proches: [{ id: 'APP-001', type: 'application', raisons: [{ code: 'mots_proches' }] }] })
  })
})

describe('délai de fin de support en clair (rejeu du 15 décembre, point 5)', () => {
  it('« moins de 2 ans » reste un cran : le délai est dit en mois puis en années', async () => {
    const { delaiEnClair } = await import('../src/requetes/fin-support.ts')
    expect(delaiEnClair('2027-03-31', '2026-12-15')).toBe('dans 3 mois')
    expect(delaiEnClair('2027-01-05', '2026-12-15')).toBe("dans moins d'un mois")
    expect(delaiEnClair('2028-09-01', '2026-12-15')).toBe('dans 20 mois')
    expect(delaiEnClair('2029-06-30', '2026-12-15')).toBe('dans 2 ans')
    expect(delaiEnClair('2023-10-10', '2026-12-15')).toBe('depuis 3 ans')
    expect(delaiEnClair('2026-12-15', '2026-12-15')).toBe("aujourd'hui")
  })
})
