import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import { lireEvenement } from '~/utils/chat'
import { cleErreurChat } from '~/utils/chat-session'

// UX-E13-L6, étape Contrat : les nouveaux événements du flux sont lus par le front, et chaque code annoncé par le serveur a son texte dans `locales/fr`
// (aucun texte en dur). Les composants viennent de la branche front.

const textes = chat as unknown as {
  depot: Record<string, string>
  erreur: Record<string, string>
  annulation: Record<string, string>
  progression: Record<string, string>
  question: { lecture: Record<string, string>; choix: Record<string, string> }
  source: { ecart_cellule: Record<string, string>; non_reprise: Record<string, string> }
  masse: { source: Record<string, string> }
}

// Les listes sont celles du domaine (`RAISONS_ECART_CELLULE`, `RAISONS_NON_REPRISE`, `CODES_QUESTION_LECTURE`, `RAISONS_ANNULATION`) ; le front ne les importe pas.
const RAISONS_ECART_CELLULE = ['cellule_hors_source', 'cellule_vide', 'brut_different', 'hors_ligne', 'calcul_non_permis', 'champ_inconnu', 'sans_identite']
const RAISONS_NON_REPRISE = ['total', 'titre', 'vide', 'type_non_pris', 'hors_sujet', 'non_lue', 'sans_objet', 'deja_dans_cadre', 'dependance_non_creee']
const CODES_QUESTION_LECTURE = ['lecture_partielle', 'sans_objet']

describe('événements du flux (UX-E13-L6)', () => {
  it('lit la progression de la lecture et le retrait d\'un fichier ; une forme invalide est ignorée', () => {
    expect(lireEvenement({ type: 'progression', lecture: 'TAB-1', lues: 300, total: 2000 })).toEqual({ type: 'progression', lecture: 'TAB-1', lues: 300, total: 2000 })
    expect(lireEvenement({ type: 'fichier_retire', fichier: 'F2' })).toEqual({ type: 'fichier_retire', fichier: 'F2' })
    expect(lireEvenement({ type: 'progression', lecture: 'TAB-1', lues: '300', total: 2000 })).toBeUndefined()
    expect(lireEvenement({ type: 'fichier_retire' })).toBeUndefined()
  })
})

describe('textes des codes de la lecture et du retrait', () => {
  it('chaque raison d\'écart, de non-reprise et chaque question de lecture a son texte', () => {
    for (const r of RAISONS_ECART_CELLULE) expect(textes.source.ecart_cellule[r], r).toBeTruthy()
    for (const r of RAISONS_NON_REPRISE) expect(textes.source.non_reprise[r], r).toBeTruthy()
    for (const q of CODES_QUESTION_LECTURE) expect(textes.question.lecture[q], q).toBeTruthy()
    for (const c of ['continuer', 'proposer', 'creer', 'ignorer']) expect(textes.question.choix[c], c).toBeTruthy()
  })
  it('l\'avertissement au dépôt, la progression et les comptes de création sont traduits', () => {
    expect(textes.depot['avertissement']).toContain('lu par l\'assistant')
    expect(textes.progression['lecture']).toContain('{lues}')
    for (const c of ['a_creer', 'non_reprises', 'ecartees_preuve', 'creees', 'liens_crees']) expect(textes.masse.source[c], c).toBeTruthy()
  })
  it('retirer un fichier : bouton, confirmation, pastille, raison d\'annulation et erreur', () => {
    for (const c of ['retirer_fichier', 'retire', 'retirer_titre', 'retirer_texte', 'retirer_confirmer', 'retirer_annuler']) expect(textes.depot[c], c).toBeTruthy()
    expect(textes.annulation['fichier_retire']).toBeTruthy()
    // Le code est aussi un refus de lecture de source (UX-E13-L6) : son texte vient des refus de source, l'erreur de retrait garde sa propre clé.
    expect(cleErreurChat('fichier_retire')).toBe('chat.question.refus_source.fichier_retire')
    expect(textes.erreur['fichier_retire']).toBeTruthy()
    expect(cleErreurChat('non_implemente')).toBe('chat.erreur.non_implemente')
    expect(textes.erreur['non_implemente']).toBeTruthy()
  })
})
