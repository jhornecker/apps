import { Conversation, OrigineMasse, type Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { fichierDisponible, vueOrigineMasse } from '../src/index.ts'
import { demarrer } from './chat-masse-outils.ts'

// UX-E13-L5, contrat de la vue : ce que le client lit d'une source. Les lignes à arbitrer (libellés, valeurs brutes, candidats) ne sortent jamais ;
// les questions directes sortent avec leur lecture ; un message qui porte un tableau est marqué ; le fichier est un geste servi.

const T = '2026-12-08T10:00:00.000Z'
const ligne = (n: number) => ({
  cible: `INI-${String(100 + n)}`, rang: 10 + n, titre: `Initiative ${String(n)}`, empreinte: 'emp', issue: 'modifiee', raison: null, motif: null, champ: null,
  valeurs: [{ champ: 'coutBuild', avant: { genre: 'montant', euros: 1000 }, apres: { genre: 'montant', euros: 2000 } }], cibles: [{ champ: 'coutBuild', valeur: 2000 }], bilan: null,
})
const SECRET = 'Passerelle-confidentielle'
const source = (arbitrage: 'aucun' | 'chat' | 'fichier', surcharge: object = {}) => ({
  lecture: 'TAB-1', genre: 'document', fichier: 'F1', nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative',
  colonnes: [{ rang: 2, entete: 'Montant', role: 'champ', champ: 'coutBuild', etat: 'sure', raison: null }],
  aProbleme: [{ rang: 200, cible: null, libelle: SECRET, probleme: 'nom_ambigu', champ: null, brut: 'valeur-brute-secrete', candidats: [{ id: 'INI-021', titre: 'Titre-candidat' }], valeurs: [{ champ: 'coutBuild', valeur: 1234 }] }],
  comptes: { lues: 3, sures: 2, problemes: 1, decisions: arbitrage === 'fichier' ? 6 : 1, nonModifiables: 0, inchangees: 0, sansCorrespondance: 0, colonnesUtilisees: 1, colonnesIncertainesIgnorees: 0 },
  arbitrage, depuisArbitrage: false, ...surcharge,
})
const proposition = (arbitrage: 'aucun' | 'chat' | 'fichier', statut = 'en_attente'): Proposition => ({
  id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: T, statut, fondeeSurDonnees: true, objets: [], synthese: [], resultat: [], erreur: null, prealables: [], collecte: null, modification: null, creation: null,
  masse: { origine: { genre: 'source', source: source(arbitrage) }, lignes: [ligne(1), ligne(2)], comptes: { lignes: 2, modifiees: 2, inchangees: 0, refusees: 0 }, alertes: [], infos: [], traitees: 0, bilan: null, progresLe: null, arretDemande: false },
}) as unknown as Proposition

const tableau = {
  id: 'TAB-1', genre: 'document', fichier: 'F1', message: null, nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative', empreinte: 'e'.repeat(16), lignes: 3, profils: [], colonnes: [],
  questions: [{ id: 'QST-1', nature: 'colonne', code: 'unite_contradictoire', colonne: 2, entete: 'Montant', ligne: null, champ: 'coutBuild', brut: null, choix: [{ cle: 'euros' }, { cle: 'milliers_euros' }, { cle: 'ne_pas_utiliser' }], reponse: null }],
  depuisArbitrage: false, modele: 'm', versionPrompt: '1', creeLe: T,
}

describe('vue d\'une masse depuis une source (UX-E13-L5)', () => {
  it('la source rendue au client n\'a pas `aProbleme` : ni libellé, ni valeur brute, ni candidat', () => {
    const p = proposition('chat')
    const vue = vueOrigineMasse(p.masse?.origine ?? (() => { throw new Error('masse') })())
    expect(vue.genre).toBe('source')
    expect(JSON.stringify(vue)).not.toMatch(/aProbleme|Passerelle|valeur-brute|Titre-candidat/)
    if (vue.genre === 'source') expect(vue.source.comptes).toMatchObject({ lues: 3, sures: 2, problemes: 1 })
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
    expect(r.valeur.questions).toEqual([{ ...tableau.questions[0], lecture: 'TAB-1', choix: tableau.questions[0]?.choix.map((x) => ({ ...x, objet: null, titre: null })) }])
    expect(r.valeur.messages.map((m) => (m.role === 'utilisateur' ? m.tableauMasque : null))).toEqual([true, false])
    expect(r.valeur.propositions[0]?.masse?.gestes.telecharger).toBe(true)
    expect(JSON.stringify(r.valeur)).not.toMatch(/aProbleme|Passerelle-confidentielle|valeur-brute-secrete|Titre-candidat|profils/)
  })
})
