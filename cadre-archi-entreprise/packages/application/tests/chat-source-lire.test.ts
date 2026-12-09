import { Conversation, type FichierChat, type Initiative } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { lireSource } from '../src/chat/source/lire-source.ts'
import { objets } from './outils.ts'

// UX-E13-L3, RG-SRC-01 : la source est lue par le code. Données fictives.

const T = '2026-12-08T10:00:00.000Z'
const utilisateur = (texte: string) => ({ role: 'utilisateur' as const, date: T, texte, fichiers: [], contexte: null })
const assistant = (texte: string) => ({ role: 'assistant' as const, date: T, texte, appels: [], blocs: [], coupee: false })
const fichier = (surcharge: Partial<FichierChat> = {}): FichierChat => ({
  id: 'F1', nom: 'CR comité.docx', format: 'docx', taille: 1000, caracteres: 60, deposeLe: T, retireLe: null,
  passages: [{ repere: 'diapositive 1', texte: 'Sponsor : Direction commerciale' }, { repere: 'diapositive 3', texte: 'Lancement prévu au T3 2027' }], ...surcharge,
})
const conversation = (messages: object[] = [], fichiers: FichierChat[] = []) =>
  Conversation.parse({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, messages, fichiers })
const initiative = (qualification: object = {}): Initiative => objets.initiative({ qualification }) as Initiative

describe('texte collé', () => {
  it('le message en cours est le dernier message de l\'utilisateur ; 1 est le précédent ; le rang est absolu', () => {
    const c = conversation([utilisateur('Compte rendu : démarrage au T3 2027'), assistant('ok'), utilisateur('Remplis la fiche avec ce texte'), assistant('')])
    const courant = lireSource(c, null, { genre: 'texte_colle', message: 0 })
    expect(courant).toMatchObject({ ok: true, valeur: { genre: 'texte_colle', message: 2, fichier: null, nom: null, texte: 'Remplis la fiche avec ce texte', passages: [{ repere: { genre: 'message' }, texte: 'Remplis la fiche avec ce texte' }] } })
    const precedent = lireSource(c, null, { genre: 'texte_colle', message: 1 })
    expect(precedent).toMatchObject({ ok: true, valeur: { message: 0, texte: 'Compte rendu : démarrage au T3 2027' } })
    expect(courant.ok && precedent.ok && courant.valeur.empreinte !== precedent.valeur.empreinte).toBe(true)
  })

  it('aucun message à ce rang, ou un message blanc : source_vide', () => {
    expect(lireSource(conversation([utilisateur('texte')]), null, { genre: 'texte_colle', message: 1 })).toEqual({ ok: false, erreur: { code: 'source_vide' } })
    expect(lireSource(conversation([utilisateur('   ')]), null, { genre: 'texte_colle', message: 0 })).toEqual({ ok: false, erreur: { code: 'source_vide' } })
    expect(lireSource(conversation(), null, { genre: 'texte_colle', message: 0 })).toEqual({ ok: false, erreur: { code: 'source_vide' } })
  })
})

describe('document déposé', () => {
  it('rend les passages du fichier de la conversation, avec leur repère et le nom du fichier', () => {
    const r = lireSource(conversation([], [fichier()]), null, { genre: 'document', fichier: 'F1' })
    expect(r).toMatchObject({ ok: true, valeur: {
      genre: 'document', fichier: 'F1', message: null, nom: 'CR comité.docx',
      passages: [{ repere: { genre: 'passage', repere: 'diapositive 1' }, texte: 'Sponsor : Direction commerciale' }, { repere: { genre: 'passage', repere: 'diapositive 3' }, texte: 'Lancement prévu au T3 2027' }],
    } })
    expect(r.ok && r.valeur.texte).toBe('Sponsor : Direction commerciale\n\nLancement prévu au T3 2027')
  })

  it('un fichier absent : fichier_introuvable ; un classeur : format_source ; un document sans texte : source_vide', () => {
    expect(lireSource(conversation([], [fichier()]), null, { genre: 'document', fichier: 'F2' })).toEqual({ ok: false, erreur: { code: 'fichier_introuvable' } })
    expect(lireSource(conversation([], [fichier({ id: 'F2', nom: 'budget.xlsx', format: 'xlsx' })]), null, { genre: 'document', fichier: 'F2' })).toEqual({ ok: false, erreur: { code: 'format_source' } })
    expect(lireSource(conversation([], [fichier({ passages: [{ repere: 'p. 1', texte: ' ' }] })]), null, { genre: 'document', fichier: 'F1' })).toEqual({ ok: false, erreur: { code: 'source_vide' } })
  })
})

describe('plafond de 30 000 caractères : refusée, jamais tronquée', () => {
  it('30 000 passent, 30 001 sont refusés', () => {
    const texte = (n: number) => utilisateur('a'.repeat(n))
    expect(lireSource(conversation([texte(4000)]), null, { genre: 'texte_colle', message: 0 }).ok).toBe(true)
    const passages = (n: number) => [{ repere: 'p. 1', texte: 'a'.repeat(20_000) }, { repere: 'p. 2', texte: 'b'.repeat(n - 20_000 - 2) }]
    expect(lireSource(conversation([], [fichier({ passages: passages(30_000) })]), null, { genre: 'document', fichier: 'F1' }).ok).toBe(true)
    expect(lireSource(conversation([], [fichier({ passages: passages(30_001) })]), null, { genre: 'document', fichier: 'F1' })).toEqual({ ok: false, erreur: { code: 'source_trop_longue' } })
  })
})

describe('réponses de la Qualification', () => {
  const qualif = {
    enjeu: { reponse: 'Réduire de moitié les appels au support', valide: true },
    sponsor: { reponse: null, valide: false },
    contraintes: { reponse: 'Mise en conformité attendue fin 2027', valide: false },
  }

  it('une ligne par réponse non vide : [question] (validée | non validée) réponse ; un passage par réponse avec sa validité', () => {
    const r = lireSource(conversation(), initiative(qualif), { genre: 'qualification' })
    expect(r).toMatchObject({ ok: true, valeur: { genre: 'qualification', fichier: null, message: null, nom: null } })
    expect(r.ok && r.valeur.texte).toBe('[enjeu] (validée) Réduire de moitié les appels au support\n[contraintes] (non validée) Mise en conformité attendue fin 2027')
    expect(r.ok && r.valeur.passages).toEqual([
      { repere: { genre: 'question', question: 'enjeu', validee: true }, texte: 'Réduire de moitié les appels au support' },
      { repere: { genre: 'question', question: 'contraintes', validee: false }, texte: 'Mise en conformité attendue fin 2027' },
    ])
  })

  it('l\'empreinte change quand une réponse est modifiée ou validée, pas autrement', () => {
    const a = lireSource(conversation(), initiative(qualif), { genre: 'qualification' })
    const b = lireSource(conversation(), initiative(qualif), { genre: 'qualification' })
    const validee = lireSource(conversation(), initiative({ ...qualif, contraintes: { reponse: 'Mise en conformité attendue fin 2027', valide: true } }), { genre: 'qualification' })
    const modifiee = lireSource(conversation(), initiative({ ...qualif, enjeu: { reponse: 'Autre', valide: true } }), { genre: 'qualification' })
    expect(a.ok && b.ok && a.valeur.empreinte === b.valeur.empreinte).toBe(true)
    expect(a.ok && validee.ok && a.valeur.empreinte !== validee.valeur.empreinte).toBe(true)
    expect(a.ok && modifiee.ok && a.valeur.empreinte !== modifiee.valeur.empreinte).toBe(true)
  })

  it('aucune réponse : qualification_vide ; pas d\'initiative : source_incompatible', () => {
    expect(lireSource(conversation(), initiative(), { genre: 'qualification' })).toEqual({ ok: false, erreur: { code: 'qualification_vide' } })
    expect(lireSource(conversation(), null, { genre: 'qualification' })).toEqual({ ok: false, erreur: { code: 'source_incompatible' } })
  })
})
