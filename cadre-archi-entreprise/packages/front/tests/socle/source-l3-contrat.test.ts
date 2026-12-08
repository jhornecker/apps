import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import historique from '~/locales/fr/historique.json'
import notation from '~/locales/fr/notation.json'
import qualification from '~/locales/fr/qualification.json'
import valeur from '~/locales/fr/valeur.json'
import * as f from './source-l3-fixtures'

// UX-E13-L3, contrat : les données générées par le serveur (`source-l3-fixtures.ts`) sont lues par les types du front et chaque code qu'elles
// portent a son texte dans `locales/fr` (aucun texte en dur côté front). Les composants viennent de la branche front.

const cartes = [f.texteColle, f.texteCollePrecise, f.document, f.qualification, f.qualificationExpiree]
const textes = chat as unknown as {
  source: { titre: Record<string, string>; ecartee: Record<string, string>; repere: Record<string, string> } & Record<string, unknown>
  modification: { signal: Record<string, string> }
  outils: Record<string, string>
  erreur: Record<string, string>
}
const questions = (qualification as unknown as { question: Record<string, string> }).question
const raisons = (notation as unknown as { geste: { raison: Record<string, string> } }).geste.raison
const sourcesHistorique = (historique as unknown as { source: Record<string, string> }).source

describe('fixtures de L3', () => {
  it('chaque carte porte sa source ; chaque ligne, son appui (extraits, motif, remplace)', () => {
    for (const p of cartes) {
      expect(p.modifiable).toBe(false)
      expect(p.modification?.source).not.toBeNull()
      for (const l of p.modification?.lignes ?? []) expect(l.appui?.extraits.length, l.champ).toBeGreaterThan(0)
    }
    expect(f.texteColle.modification?.lignes.map((l) => l.appui?.remplace)).toEqual([true, false])
    expect(f.document.modification?.source).toMatchObject({ genre: 'document', fichier: 'F1', nom: 'CR comité 3 décembre.docx' })
    expect(f.document.modification?.source?.contradictions).toHaveLength(1)
    expect(f.qualification.modification?.lignes[0]?.appui).toMatchObject({ remplace: true, motif: expect.any(String) })
  })
  it('le texte collé n\'a ni fichier ni nom ; la Qualification non plus ; les lectures ne sortent jamais', () => {
    expect(f.texteColle.modification?.source).toMatchObject({ genre: 'texte_colle', fichier: null, nom: null })
    expect(f.qualification.modification?.source).toMatchObject({ genre: 'qualification', fichier: null, nom: null })
    for (const c of [f.conversationPrecision, f.conversationContradiction]) expect(JSON.stringify(c)).not.toContain('lectures')
    // La question arrive seule, avant la carte : question, réponse, puis la carte.
    for (const c of [f.conversationPrecision, f.conversationContradiction]) {
      expect(c.messages.map((m) => m.role)).toEqual(['utilisateur', 'assistant', 'utilisateur', 'assistant'])
      expect(c.messages[1]?.role === 'assistant' && c.messages[1].blocs.map((b) => b.type)).toEqual(['question'])
      expect(c.messages[3]?.role === 'assistant' && c.messages[3].blocs.map((b) => b.type)).toEqual(['proposition'])
    }
  })
  it('l\'aperçu de la Valeur donne les quatre états du geste', () => {
    expect([f.apercuPermis, f.apercuAssistantInactif, f.apercuRole, f.apercuQualificationVide].map((a) => a.remplirAssistant)).toEqual([
      { permis: true, raison: null }, { permis: false, raison: 'assistant_inactif' }, { permis: false, raison: 'role' }, { permis: false, raison: 'qualification_vide' },
    ])
  })
  it('les notes d\'historique portent le genre et le nom de la source, jamais son texte', () => {
    expect([f.noteTexteColle, f.noteDocument, f.noteQualification].map((n) => n.source)).toEqual([
      { genre: 'texte_colle', nom: null }, { genre: 'document', nom: 'CR comité 3 décembre.docx' }, { genre: 'qualification', nom: null },
    ])
    expect(f.noteSansSource.source).toBeNull()
  })
})

describe('comptes lus des fixtures', () => {
  it('chaque source porte ses comptes en nombres', () => {
    expect(cartes.map((p) => [p.modification?.source?.lus, p.modification?.source?.nonValidees])).toEqual([[1, 0], [1, 0], [8, 0], [10, 1], [10, 1]])
  })
})

describe('textes de L3', () => {
  it('chaque genre, chaque raison d\'écart, chaque question citée et chaque signal émis a son texte', () => {
    for (const g of f.GENRES_EMIS) {
      expect(textes.source.titre[g], g).toBeTruthy()
      expect(sourcesHistorique[g], g).toBeTruthy()
    }
    for (const r of f.RAISONS_EMISES) expect(textes.source.ecartee[r], r).toBeTruthy()
    for (const q of f.QUESTIONS_EMISES) expect(questions[q], q).toBeTruthy()
    for (const s of f.SIGNAUX_EMIS) expect(textes.modification.signal[s], s).toBeTruthy()
  })
  it('les textes fixes du bloc source, de l\'onglet Valeur, des erreurs et de l\'outil sont posés', () => {
    for (const k of ['extrait', 'non_validee', 'remplace', 'motif', 'non_trouves', 'ecartees', 'contradiction']) expect(textes.source[k], k).toBeTruthy()
    expect(textes.source.repere['passage']).toBeTruthy()
    expect(textes.source.repere['question']).toBeTruthy()
    expect(textes.outils['remplir_depuis_source']).toBeTruthy()
    for (const e of ['source_trop_longue', 'format_source']) expect(textes.erreur[e], e).toBeTruthy()
    expect(valeur.assistant.bouton).toBeTruthy()
    expect(valeur.assistant.demande).toBeTruthy()
    for (const r of ['assistant_inactif', 'role', 'qualification_vide']) expect(raisons[r], r).toBeTruthy()
  })
})
