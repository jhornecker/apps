import { describe, expect, it } from 'vitest'
import { Conversation, ConvId, MessageChat, ObjetPropose, Proposition } from '../src/index.ts'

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
