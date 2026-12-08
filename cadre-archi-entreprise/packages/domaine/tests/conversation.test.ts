import { describe, expect, it } from 'vitest'
import { BilanEtape, BlocChat, ChoixCorrespondance, Conversation, CorrespondanceValeur, ConvId, MessageChat, ModificationProposee, ObjetPropose, Proposition, ValeurAffichee } from '../src/index.ts'

const base = { id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'Essai', creeLe: '2026-11-30T10:00:00.000Z', modifieLe: '2026-11-30T10:00:00.000Z', enCours: null, messages: [], fichiers: [] }

describe('Conversation', () => {
  it('accepte une conversation vide et pose les valeurs par défaut', () => {
    const c = Conversation.parse(base)
    expect(c.propositions).toEqual([])
  })
  it('refuse un ID qui pourrait servir de chemin', () => {
    for (const id of ['CNV-../../etc', 'CNV-0123456789AB', 'cnv-0123456789ab', 'CNV-0123456789ab/x', '../CNV-0123456789ab']) expect(ConvId.safeParse(id).success).toBe(false)
    expect(ConvId.safeParse('CNV-0123456789ab').success).toBe(true)
  })
  it('refuse un champ inconnu (objet strict) et un rôle de message inconnu', () => {
    expect(Conversation.safeParse({ ...base, extra: 1 }).success).toBe(false)
    expect(MessageChat.safeParse({ role: 'systeme', date: base.creeLe, texte: 'x' }).success).toBe(false)
  })
  it('valeurs par défaut d’un message utilisateur et d’un message assistant', () => {
    expect(MessageChat.parse({ role: 'utilisateur', date: base.creeLe, texte: 'x' })).toMatchObject({ fichiers: [] })
    expect(MessageChat.parse({ role: 'assistant', date: base.creeLe, texte: 'x' })).toMatchObject({ appels: [], blocs: [] })
  })
  it('plafonne le message utilisateur à 4 000 caractères', () => {
    expect(MessageChat.safeParse({ role: 'utilisateur', date: base.creeLe, texte: 'x'.repeat(4001) }).success).toBe(false)
  })
})

describe('Proposition', () => {
  const objet = { cle: 'o1', type: 'gap', champs: { titre: 'T' }, liens: [], fichiers: [] }
  it('accepte un objet proposé, refuse une clé ou un type invalides', () => {
    expect(ObjetPropose.safeParse(objet).success).toBe(true)
    expect(ObjetPropose.safeParse({ ...objet, cle: '../x' }).success).toBe(false)
    expect(ObjetPropose.safeParse({ ...objet, type: 'flux' }).success).toBe(false)
  })
  it('exige un jeton hexadécimal de 48 caractères', () => {
    const p = { id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: base.creeLe, expireLe: base.creeLe, statut: 'en_attente', fondeeSurDonnees: false, objets: [objet], synthese: [] }
    expect(Proposition.safeParse(p).success).toBe(true)
    expect(Proposition.safeParse({ ...p, jeton: 'zz' }).success).toBe(false)
    // UX-E11 : une collecte n'a pas d'objets (le classeur fait foi) ; le minimum d'une création est contrôlé par `construireProposition`.
    expect(Proposition.safeParse({ ...p, objets: [], collecte: { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } } }).success).toBe(true)
    expect(Proposition.safeParse({ ...p, objets: Array.from({ length: 11 }, () => objet) }).success).toBe(false)
    // Règle croisée : aucun objet sans collecte, aucun objet avec une collecte.
    expect(Proposition.safeParse({ ...p, objets: [] }).success).toBe(false)
    expect(Proposition.safeParse({ ...p, collecte: { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } } }).success).toBe(false)
    expect(Proposition.parse(p).collecte).toBeNull()
  })
})

describe('Saisie par l\'assistant (UX-E13-L1)', () => {
  const modification = {
    cible: 'INI-011', type: 'initiative', titre: 'Observabilité', empreinte: 'abc123',
    changements: [{ champ: 'priorite', valeur: 'p1' }],
    lignes: [{ champ: 'priorite', avant: { genre: 'code', code: 'p2' }, apres: { genre: 'code', code: 'p1' }, derive: false }],
    alertes: [], infos: [],
  }
  const p = { id: 'PRO-2', jeton: 'a'.repeat(48), creeLe: base.creeLe, expireLe: base.creeLe, statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [] }

  it('une conversation d\'avant se relit : contexte, modification et bilan prennent leurs défauts', () => {
    expect(MessageChat.parse({ role: 'utilisateur', date: base.creeLe, texte: 'x' })).toMatchObject({ contexte: null })
    expect(Proposition.safeParse({ ...p, objets: [{ cle: 'o1', type: 'gap', champs: {}, liens: [], fichiers: [] }] })).toMatchObject({ success: true, data: { modification: null } })
    expect(ModificationProposee.parse(modification).bilan).toEqual([])
  })
  it('règle croisée : exactement un de objets, collecte, modification', () => {
    expect(Proposition.safeParse({ ...p, modification }).success).toBe(true)
    expect(Proposition.safeParse({ ...p }).success).toBe(false)
    expect(Proposition.safeParse({ ...p, objets: [{ cle: 'o1', type: 'gap', champs: {}, liens: [], fichiers: [] }], modification }).success).toBe(false)
    const collecte = { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } }
    expect(Proposition.safeParse({ ...p, collecte, modification }).success).toBe(false)
    const r = Proposition.safeParse({ ...p })
    expect(r.success ? [] : r.error.issues.map((i) => i.message)).toEqual(['proposition_incoherente'])
  })
  it('le contexte de page est discriminé et strict ; le bloc résultat est un bloc de conversation', () => {
    const ctx = { page: 'fiche', objet: 'INI-007', type: 'initiative', titre: 'Portail', statut: 'brouillon', onglet: 'synthese' }
    expect(MessageChat.safeParse({ role: 'utilisateur', date: base.creeLe, texte: 'x', contexte: ctx }).success).toBe(true)
    expect(MessageChat.safeParse({ role: 'utilisateur', date: base.creeLe, texte: 'x', contexte: { ...ctx, extra: 1 } }).success).toBe(false)
    expect(MessageChat.safeParse({ role: 'utilisateur', date: base.creeLe, texte: 'x', contexte: { page: 'ignore' } }).success).toBe(true)
    expect(BlocChat.safeParse({ type: 'resultat', proposition: 'PRO-2' }).success).toBe(true)
  })
  it('ValeurAffichee refuse un genre inconnu', () => {
    expect(ValeurAffichee.safeParse({ genre: 'code', code: 'p1' }).success).toBe(true)
    expect(ValeurAffichee.safeParse({ genre: 'html', html: '<b>' }).success).toBe(false)
  })
})

describe('Valeurs sans correspondance et création alignée (UX-E13-L2)', () => {
  const objet = { cle: 'o1', type: 'nc', champs: { titre: 'T' }, liens: [], fichiers: [] }
  const p = { id: 'PRO-3', jeton: 'a'.repeat(48), creeLe: base.creeLe, expireLe: base.creeLe, statut: 'en_attente', fondeeSurDonnees: false, objets: [objet], synthese: [] }
  const creation = {
    objets: [{ cle: 'o1', type: 'nc', titre: 'T', lignes: [], liens: [], alertes: [], infos: [] }],
    complements: [],
  }
  const prealable = { genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }
  const correspondance = {
    id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: { type: 'initiative', id: null, titre: null }, proche: null, existantes: [{ code: 'finance', nombre: 4 }],
    creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' }, occurrences: 1, statut: 'en_attente', choix: null, creeLe: base.creeLe,
  }

  it('une conversation d\'avant L2 se relit avec les défauts', () => {
    expect(Conversation.parse(base).correspondances).toEqual([])
    expect(Proposition.parse(p)).toMatchObject({ creation: null, prealables: [] })
  })
  it('règle croisée : une création porte des objets de mêmes clés ; un préalable ne va pas sur une collecte', () => {
    expect(Proposition.safeParse({ ...p, creation }).success).toBe(true)
    expect(Proposition.safeParse({ ...p, objets: [], creation }).success).toBe(false)
    expect(Proposition.safeParse({ ...p, creation: { ...creation, objets: [{ ...creation.objets[0], cle: 'o2' }] } }).success).toBe(false)
    expect(Proposition.safeParse({ ...p, prealables: [prealable] }).success).toBe(true)
    expect(Proposition.safeParse({ ...p, objets: [], prealables: [prealable], collecte: { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } } }).success).toBe(false)
  })
  it('BilanEtape accepte la création d\'un portefeuille ; BlocChat le bloc correspondance', () => {
    expect(BilanEtape.safeParse({ commande: 'creerPortefeuille', statut: 'appliquee', erreur: null }).success).toBe(true)
    expect(BilanEtape.safeParse({ commande: 'inconnue', statut: 'appliquee', erreur: null }).success).toBe(false)
    expect(BlocChat.safeParse({ type: 'correspondance', correspondance: 'COR-1' }).success).toBe(true)
    expect(BlocChat.safeParse({ type: 'correspondance', correspondance: '../x' }).success).toBe(false)
  })
  it('CorrespondanceValeur et ChoixCorrespondance : formes strictes', () => {
    expect(CorrespondanceValeur.safeParse(correspondance).success).toBe(true)
    expect(CorrespondanceValeur.safeParse({ ...correspondance, brut: '' }).success).toBe(false)
    expect(CorrespondanceValeur.safeParse({ ...correspondance, extra: 1 }).success).toBe(false)
    expect(ChoixCorrespondance.safeParse({ genre: 'existante', code: 'finance' }).success).toBe(true)
    expect(ChoixCorrespondance.safeParse({ genre: 'creer' }).success).toBe(true)
    expect(ChoixCorrespondance.safeParse({ genre: 'creer', code: 'x' }).success).toBe(false)
    expect(Conversation.safeParse({ ...base, correspondances: [correspondance] }).success).toBe(true)
    expect(Conversation.safeParse({ ...base, correspondances: Array.from({ length: 51 }, () => correspondance) }).success).toBe(false)
  })
})
