import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import fiche from '~/locales/fr/fiche.json'
import { cleErreurChat } from '~/utils/chat-session'
import * as f from './source-l5-fixtures'

// UX-E13-L5, contrat : les données générées par le serveur (`source-l5-fixtures.ts`) sont lues par les types du front et chaque code qu'elles
// annoncent a son texte dans `locales/fr` (aucun texte en dur côté front). Les composants viennent de la branche front.

const textes = chat as unknown as {
  masse: { source: Record<string, string> }
  question: { colonne: Record<string, string>; refus_colonne: Record<string, string>; probleme: Record<string, string>; choix: Record<string, string>; refus_source: Record<string, string> }
  outils: Record<string, string>
  champ: Record<string, string>
  erreur: Record<string, string>
}
const libellesFiche = (fiche as unknown as { champ: Record<string, string> }).champ

describe('fixtures de L5', () => {
  it('la source rendue au client n\'a ni ligne à arbitrer, ni libellé, ni valeur brute', () => {
    expect(JSON.stringify(f.conversationFichier)).not.toMatch(/aProbleme|Passerelle-confidentielle|valeur-brute-secrete|Titre-candidat|"profils":/)
  })
  it('le fichier est un geste servi, le chat n\'en a pas ; le message au tableau est marqué', () => {
    const masse = (c: typeof f.conversationFichier) => c.propositions[0]?.masse
    expect(masse(f.conversationFichier)?.gestes.telecharger).toBe(true)
    expect(masse(f.conversationChat)?.gestes.telecharger).toBe(false)
    const m = f.conversationFichier.messages[0]
    expect(m !== undefined && m.role === 'utilisateur' && m.tableauMasque).toBe(true)
    expect(f.conversationFichier.questions[0]).toMatchObject({ id: 'QST-1', lecture: 'TAB-1', nature: 'colonne', code: 'unite_contradictoire' })
  })
})

describe('textes de L5', () => {
  it('chaque raison de colonne a son texte : une question pour une incertaine, une phrase pour une refusée', () => {
    for (const r of f.RAISONS_COLONNE_EMISES) {
      const texte = f.RAISONS_COLONNE_INCERTAINES.includes(r) ? textes.question.colonne[r] : textes.question.refus_colonne[r]
      expect(texte, r).toBeTruthy()
    }
  })
  it('chaque problème de ligne et chaque refus de source a son texte', () => {
    for (const c of f.CODES_QUESTION_LIGNE_EMIS) expect(textes.question.probleme[c], c).toBeTruthy()
    for (const c of f.REFUS_EMIS) expect(textes.question.refus_source[c], c).toBeTruthy()
  })
  it('chaque clé de choix des fixtures a son texte, et l\'outil son libellé de progression', () => {
    for (const q of [...f.conversationFichier.questions, ...f.conversationChat.questions]) for (const c of q.choix) if (c.objet === null) expect(textes.question.choix[/^ligne_\d+$/.test(c.cle) ? 'ligne' : c.cle], c.cle).toBeTruthy()
    expect(textes.outils['preparer_masse_source']).toBeTruthy()
  })
  it('le résumé chiffré et le geste de téléchargement ont leur texte', () => {
    for (const k of ['resume', 'resume_fichier', 'oui_appliquer', 'a_arbitrer', 'telecharger', 'non_arbitrees', 'detail', 'colonnes_incertaines_ignorees']) expect(textes.masse.source[k], k).toBeTruthy()
  })
})

describe('libellés et refus de L5', () => {
  it('tout champ qu\'une source peut mettre à jour a son libellé (`chat.champ.*` ou `fiche.champ.*`), jamais la clé brute', () => {
    expect(f.CHAMPS_MASSABLES_EMIS.length).toBeGreaterThan(0)
    const sans = f.CHAMPS_MASSABLES_EMIS.filter((c) => !textes.champ[c] && !libellesFiche[c])
    expect(sans).toEqual([])
  })
  it('chaque champ cité par les fixtures (colonnes, associations, valeurs) est un champ du catalogue, donc libellé', () => {
    for (const conv of [f.conversationFichier, f.conversationChat]) {
      const o = conv.propositions[0]?.masse?.origine
      if (o === undefined || o.genre !== 'source') continue
      for (const c of o.source.colonnes) if (c.champ !== null) expect(f.CHAMPS_MASSABLES_EMIS, c.champ).toContain(c.champ)
      for (const a of o.source.associations) expect(f.CHAMPS_MASSABLES_EMIS, a.champ).toContain(a.champ)
    }
  })
  it('chaque refus de la réponse à une question a son texte', () => {
    for (const code of ['reponse_exclusive', 'question_inconnue', 'deja_repondue', 'choix_invalide']) {
      expect(cleErreurChat(code), code).toBe(`chat.erreur.${code}`)
      expect(textes.erreur[code], code).toBeTruthy()
    }
  })
})
