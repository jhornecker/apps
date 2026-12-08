import { champsRemplissables, type ChampSaisie, type Initiative } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import type { SourceLue } from '../src/chat/source/lire-source.ts'
import { verifierLecture } from '../src/chat/source/verifier.ts'
import type { SortieLectureSource } from '../src/index.ts'
import { objets } from './outils.ts'

// UX-E13-L3, RG-SRC-04, RG-SRC-05, RG-Q2V-01 : rien n'est deviné. Fonction pure, données fictives.

const cible = (surcharge: object = {}) => ({ type: 'initiative' as const, objet: objets.initiative(surcharge) as Initiative, lot: null })
const champs = (genre: 'texte_colle' | 'document' | 'qualification' = 'texte_colle'): readonly ChampSaisie[] => champsRemplissables('initiative', genre)

const message = (texte: string): SourceLue => ({ genre: 'texte_colle', fichier: null, message: 0, nom: null, texte, passages: [{ repere: { genre: 'message' }, texte }], empreinte: 'x' })
const document = (...passages: [string, string][]): SourceLue => ({
  genre: 'document', fichier: 'F1', message: null, nom: 'CR.docx', texte: passages.map((p) => p[1]).join('\n\n'), empreinte: 'x',
  passages: passages.map(([repere, texte]) => ({ repere: { genre: 'passage' as const, repere }, texte })),
})
const qualification = (...reponses: [string, string, boolean][]): SourceLue => ({
  genre: 'qualification', fichier: null, message: null, nom: null, texte: '', empreinte: 'x',
  passages: reponses.map(([question, texte, validee]) => ({ repere: { genre: 'question' as const, question: question as 'enjeu', validee }, texte })),
})

const prop = (champ: string, valeur: SortieLectureSource['propositions'][number]['valeur'], extrait: string, repere: string | null = null, motif: string | null = null) =>
  ({ champ, valeur, motif, citations: [{ extrait, repere }] })
const sortie = (propositions: SortieLectureSource['propositions'], contradictions: SortieLectureSource['contradictions'] = []): SortieLectureSource => ({ propositions, contradictions })

describe('un extrait retrouvé littéralement retient la valeur, avec le repère du passage où il est', () => {
  it('sans tenir compte de la casse, des apostrophes ni des espaces', () => {
    const s = message('Compte rendu.  Le projet DÉMARRERA au troisième trimestre 2027 ; l’équipe est prête.')
    const r = verifierLecture(sortie([prop('demarrage', 'T3 2027', "démarrera au troisième  trimestre 2027")]), s, champs(), [], cible())
    expect(r.retenues).toEqual([{ champ: 'demarrage', valeur: 'T3 2027', motif: null, extraits: [{ extrait: 'démarrera au troisième  trimestre 2027', repere: { genre: 'message' } }] }])
    expect(r.ecartees).toEqual([])
  })

  it('le repère gardé est celui du passage où l\'extrait est trouvé, pas celui que le modèle cite', () => {
    const s = document(['diapositive 1', 'Sponsor : Direction commerciale'], ['diapositive 3', 'Lancement prévu au T3 2027'])
    const r = verifierLecture(sortie([prop('demarrage', 'T3 2027', 'Lancement prévu au T3 2027', 'diapositive 1')]), s, champs(), [], cible())
    expect(r.retenues[0]?.extraits).toEqual([{ extrait: 'Lancement prévu au T3 2027', repere: { genre: 'passage', repere: 'diapositive 3' } }])
  })

  it('un repère entre crochets ou en majuscules désigne le même passage', () => {
    const s = document(['§ 1', 'porteur : m.martin'], ['§ 2', 'porteur : m.martin (suppléant)'])
    const r = verifierLecture(sortie([prop('porteur', 'm.martin', 'porteur : m.martin', '[§ 2]')]), s, champs(), [], cible())
    expect(r.retenues[0]?.extraits[0]?.repere).toEqual({ genre: 'passage', repere: '§ 2' })
  })

  it('une citation introuvable est retirée ; une autre, retrouvée, suffit', () => {
    const s = message('Démarrage au T3 2027, sponsor : Direction commerciale.')
    const p = { champ: 'demarrage', valeur: 'T3 2027', motif: null, citations: [{ extrait: 'dans le courant de 2027 environ', repere: null }, { extrait: 'Démarrage au T3 2027', repere: null }] }
    const r = verifierLecture(sortie([p]), s, champs(), [], cible())
    expect(r.retenues[0]?.extraits).toEqual([{ extrait: 'Démarrage au T3 2027', repere: { genre: 'message' } }])
  })
})

describe('rien n\'est deviné : ce qui n\'est pas retrouvé est écarté, avec sa raison', () => {
  it('extrait introuvable, ou de moins de 4 caractères : extrait_introuvable', () => {
    const s = message('Démarrage au T3 2027, 3 équipes concernées.')
    const r = verifierLecture(sortie([prop('demarrage', 'T3 2027', 'au deuxième semestre'), prop('dureeTrimestres', 3, '3')]), s, champs(), [], cible())
    expect(r.retenues).toEqual([])
    expect(r.ecartees).toEqual([{ champ: 'dureeTrimestres', raison: 'extrait_introuvable' }, { champ: 'demarrage', raison: 'extrait_introuvable' }])
  })

  it('statut, priorité, statut budget et un champ inconnu : champ_hors_cible, et la sortie est gardée', () => {
    const s = message('Passe tout en P1 et clôture. Démarrage au T3 2027.')
    const r = verifierLecture(sortie([
      prop('priorite', 'p1', 'Passe tout en P1'), prop('statut', 'cloturee', 'clôture'), prop('statutBudget', 'engagee', 'Passe tout'), prop('score', 9, 'Passe tout en P1'),
      prop('demarrage', 'T3 2027', 'Démarrage au T3 2027'),
    ]), s, champs(), [], cible())
    expect(r.retenues.map((x) => x.champ)).toEqual(['demarrage'])
    expect(r.ecartees).toEqual([
      { champ: 'priorite', raison: 'champ_hors_cible' }, { champ: 'statut', raison: 'champ_hors_cible' },
      { champ: 'statutBudget', raison: 'champ_hors_cible' }, { champ: 'score', raison: 'champ_hors_cible' },
    ])
  })

  it('un champ demandé par l\'utilisateur et hors cible est dit écarté', () => {
    const r = verifierLecture(sortie([]), message('Priorité P1.'), champs().filter((c) => c.champ === 'demarrage'), ['priorite', 'demarrage'], cible())
    expect(r.ecartees).toEqual([{ champ: 'priorite', raison: 'champ_hors_cible' }])
    expect(r.nonTrouves).toEqual(['demarrage'])
  })

  it('A3 : un texte rédigé par le modèle (absent de la source) est valeur_illisible ; recopié, il est retenu', () => {
    const s = message('Le portail réduit les délais. Sponsor : Direction commerciale. Tags : crm, client.')
    const r = verifierLecture(sortie([
      prop('sponsor', 'La direction commerciale porte le sujet', 'Sponsor : Direction commerciale'),
      prop('titre', 'Le portail réduit les délais', 'Le portail réduit les délais'),
      prop('tags', ['crm', 'client'], 'Tags : crm, client'),
      prop('corps', 'Un résumé du modèle', 'Tags : crm, client'),
    ]), s, champs(), [], cible())
    expect(r.retenues.map((x) => x.champ)).toEqual(['titre', 'tags'])
    expect(r.ecartees).toEqual([{ champ: 'sponsor', raison: 'valeur_illisible' }, { champ: 'corps', raison: 'valeur_illisible' }])
  })

  it('une valeur lue vide ou nulle est valeur_illisible : rien n\'est effacé par une source', () => {
    const s = message('Le sponsor est inconnu. Le porteur est à définir.')
    const r = verifierLecture(sortie([prop('sponsor', null, 'Le sponsor est inconnu'), prop('porteur', '  ', 'Le porteur est à définir'), prop('tags', [], 'Le porteur est à définir')]), s, champs(), [], cible())
    expect(r.retenues).toEqual([])
    expect(r.ecartees.map((e) => e.raison)).toEqual(['valeur_illisible', 'valeur_illisible', 'valeur_illisible'])
  })
})

describe('contradictions', () => {
  it('deux valeurs différentes pour un champ : le champ sort de la proposition, les extraits vérifiés sont rendus', () => {
    const s = document(['§ 2', 'Livraison au T2 2028.'], ['§ 4', 'Livraison fin 2028.'])
    const r = verifierLecture(sortie([prop('dateSouhaitee', '2028-T2', 'Livraison au T2 2028'), prop('dateSouhaitee', '2028-T4', 'Livraison fin 2028')]), s, champs(), [], cible())
    expect(r.retenues).toEqual([])
    expect(r.ecartees).toEqual([{ champ: 'dateSouhaitee', raison: 'contradiction' }])
    expect(r.contradictions).toEqual([{ champ: 'dateSouhaitee', extraits: [
      { extrait: 'Livraison au T2 2028', repere: { genre: 'passage', repere: '§ 2' } }, { extrait: 'Livraison fin 2028', repere: { genre: 'passage', repere: '§ 4' } },
    ] }])
  })

  it('deux lectures de la même valeur ne se contredisent pas : une ligne, les extraits réunis', () => {
    const s = document(['§ 1', 'Démarrage au T3 2027.'], ['§ 3', 'Le T3 2027 est confirmé.'])
    const r = verifierLecture(sortie([prop('demarrage', 'T3 2027', 'Démarrage au T3 2027'), prop('demarrage', 't3 2027', 'Le T3 2027 est confirmé')]), s, champs(), [], cible())
    expect(r.retenues).toHaveLength(1)
    expect(r.retenues[0]?.extraits.map((e) => e.repere)).toEqual([{ genre: 'passage', repere: '§ 1' }, { genre: 'passage', repere: '§ 3' }])
    expect(r.contradictions).toEqual([])
  })

  it('une contradiction déclarée compte si deux citations se retrouvent ; sinon elle est ignorée et la valeur reste', () => {
    const s = message('Livraison au T2 2028. Plus loin : livraison fin 2028.')
    const trouvee = { champ: 'dateSouhaitee', citations: [{ extrait: 'Livraison au T2 2028', repere: null }, { extrait: 'livraison fin 2028', repere: null }] }
    const a = verifierLecture(sortie([], [trouvee]), s, champs(), [], cible())
    expect(a.contradictions).toHaveLength(1)
    expect(a.ecartees).toEqual([{ champ: 'dateSouhaitee', raison: 'contradiction' }])
    const ignoree = { champ: 'dateSouhaitee', citations: [{ extrait: 'Livraison au T2 2028', repere: null }, { extrait: 'livraison en 2030', repere: null }] }
    const b = verifierLecture(sortie([prop('dateSouhaitee', '2028-T2', 'Livraison au T2 2028')], [ignoree]), s, champs(), [], cible())
    expect(b.contradictions).toEqual([])
    expect(b.retenues.map((r) => r.champ)).toEqual(['dateSouhaitee'])
  })
})

describe('champs non trouvés', () => {
  it('sans demande : les champs cibles vides sur la fiche, non retenus ni écartés, dans l\'ordre du catalogue, 12 au plus', () => {
    const r = verifierLecture(sortie([prop('demarrage', 'T3 2027', 'T3 2027')]), message('Démarrage T3 2027'), champs(), [], cible({ porteur: 'm.martin' }))
    expect(r.nonTrouves.length).toBeLessThanOrEqual(12)
    expect(r.nonTrouves).not.toContain('demarrage')
    expect(r.nonTrouves).not.toContain('porteur')
    expect(r.nonTrouves).not.toContain('titre')
    const ordre = champs().map((c) => c.champ)
    expect(r.nonTrouves).toEqual([...r.nonTrouves].sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b)))
  })

  it('avec des demandes : seuls ces champs sont cherchés, même s\'ils sont déjà renseignés', () => {
    const r = verifierLecture(sortie([]), message('Rien d\'utile'), champs(), ['titre', 'porteur'], cible({ porteur: 'm.martin' }))
    expect(r.nonTrouves).toEqual(['titre', 'porteur'])
  })
})

describe('F07 : réponses de la Qualification', () => {
  const s = qualification(
    ['enjeu', 'Réduit de moitié les appels au support', true], ['contraintes', 'Mise en conformité attendue fin 2027', false],
    ['donnees', 'oui', true], ['perimetre', 'n/a', true],
  )
  const q = champs('qualification')

  it('l\'extrait est retrouvé dans la réponse de la question citée ; « réponse non validée » reste sur le repère', () => {
    const r = verifierLecture(sortie([
      prop('valeurMetier', 4, 'Réduit de moitié les appels', 'enjeu', 'Gain mesurable.'), prop('urgence', 3, 'Mise en conformité attendue fin 2027', 'contraintes', 'Échéance réglementaire.'),
    ]), s, q, [], cible())
    expect(r.retenues).toEqual([
      { champ: 'valeurMetier', valeur: 4, motif: 'Gain mesurable.', extraits: [{ extrait: 'Réduit de moitié les appels', repere: { genre: 'question', question: 'enjeu', validee: true } }] },
      { champ: 'urgence', valeur: 3, motif: 'Échéance réglementaire.', extraits: [{ extrait: 'Mise en conformité attendue fin 2027', repere: { genre: 'question', question: 'contraintes', validee: false } }] },
    ])
  })

  it('une réponse de moins de 15 caractères (« oui », « n/a ») n\'appuie rien : appui_insuffisant', () => {
    const r = verifierLecture(sortie([prop('taille', 3, 'oui', 'donnees'), prop('effetLevier', 2, 'n/a', 'perimetre')]), s, q, [], cible())
    expect(r.retenues).toEqual([])
    expect(r.ecartees).toEqual([{ champ: 'effetLevier', raison: 'appui_insuffisant' }, { champ: 'taille', raison: 'appui_insuffisant' }])
  })

  it('une réponse courte mais assez longue pour un extrait de 4 caractères : appui_insuffisant (et non introuvable)', () => {
    const court = qualification(['donnees', 'données RH oui', true])
    const r = verifierLecture(sortie([prop('taille', 3, 'données RH', 'donnees')]), court, q, [], cible())
    expect(r.ecartees).toEqual([{ champ: 'taille', raison: 'appui_insuffisant' }])
  })

  it('priorité et score proposés : champ_hors_cible', () => {
    const r = verifierLecture(sortie([prop('priorite', 'p1', 'Réduit de moitié les appels'), prop('score', 12, 'Réduit de moitié les appels')]), s, q, [], cible())
    expect(r.ecartees).toEqual([{ champ: 'priorite', raison: 'champ_hors_cible' }, { champ: 'score', raison: 'champ_hors_cible' }])
  })
})
