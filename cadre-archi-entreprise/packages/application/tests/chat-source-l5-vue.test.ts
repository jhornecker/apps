import { Conversation, OrigineMasse } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { fichierDisponible, vueOrigineMasse } from '../src/index.ts'
import { demarrer } from './chat-masse-outils.ts'
import { proposition, T, tableau } from './chat-source-l5-donnees.ts'

// UX-E13-L5, contrat de la vue : ce que le client lit d'une source. Les lignes à arbitrer (libellés, valeurs brutes, candidats) ne sortent jamais ;
// les questions directes sortent avec leur lecture ; un message qui porte un tableau est marqué ; le fichier est un geste servi.

describe('vue d\'une masse depuis une source (UX-E13-L5)', () => {
  it('la source rendue au client n\'a pas `aProbleme` : ni libellé, ni valeur brute, ni candidat', () => {
    const p = proposition('chat')
    const vue = vueOrigineMasse(p.masse?.origine ?? (() => { throw new Error('masse') })())
    expect(vue.genre).toBe('source')
    expect(JSON.stringify(vue)).not.toMatch(/aProbleme|Passerelle|valeur-brute|Titre-candidat/)
    if (vue.genre === 'source') expect(vue.source.comptes).toMatchObject({ lues: 6, sures: 2, problemes: 1, sansCorrespondance: 1 })
  })
  it('un segment est rendu tel quel', () => {
    const segment = OrigineMasse.parse({ genre: 'segment', segment: { origine: 'page', type: 'initiative', statut: null, filtres: {} }, consigne: [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }] })
    expect(vueOrigineMasse(segment)).toEqual(segment)
  })
  it('le fichier est un geste servi : arbitrage par fichier, ligne à arbitrer, proposition ni annulée ni expirée ni remplacée', () => {
    const masse = (arbitrage: 'aucun' | 'chat' | 'fichier') => proposition(arbitrage).masse
    for (const a of ['aucun', 'chat'] as const) expect(fichierDisponible(masse(a) ?? (() => { throw new Error('m') })(), 'en_attente')).toBe(false)
    const m = masse('fichier') ?? (() => { throw new Error('m') })()
    expect(fichierDisponible(m, 'en_attente')).toBe(true)
    expect(fichierDisponible(m, 'executee')).toBe(true)
    for (const s of ['annulee', 'remplacee', 'expiree'] as const) expect(fichierDisponible(m, s)).toBe(false)
  })
  it('la conversation relue sert les questions avec leur lecture, marque le message au tableau masqué et ne sert aucune ligne à arbitrer', async () => {
    const e = demarrer(['architecte'], [])
    const c = await e.conversations.creer(e.utilisateur, T)
    await e.conversations.ecrire(Conversation.parse({
      ...c, messages: [{ role: 'utilisateur', date: T, texte: 'Mets à jour avec ce tableau', tableau: 'TAB-1' }, { role: 'utilisateur', date: T, texte: 'Merci' }],
      propositions: [proposition('fichier')], tableaux: [tableau],
    }))
    const r = await e.cas.lireConversation({ id: c.id })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.questions.map((q) => q.id)).toEqual(['QST-1', 'QST-2', 'QST-3'])
    expect(r.valeur.questions[0]).toEqual({ ...tableau.questions[0], progression: null, parType: [], type: null, lecture: 'TAB-1', choix: tableau.questions[0]?.choix.map((x) => ({ ...x, objet: null, titre: null })) })
    expect(r.valeur.questions[1]).toMatchObject({ code: 'nom_ambigu', type: 'initiative', brut: 'Passerelle API' })
    expect(r.valeur.messages.map((m) => (m.role === 'utilisateur' ? m.tableauMasque : null))).toEqual([true, false])
    expect(r.valeur.propositions[0]?.masse?.gestes.telecharger).toBe(true)
    expect(JSON.stringify(r.valeur)).not.toMatch(/aProbleme|Passerelle-confidentielle|valeur-brute-secrete|Titre-candidat|"profils":/)
  })
})
