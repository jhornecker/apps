import { describe, expect, it } from 'vitest'
import {
  BlocChat, CorrespondanceColonne, Conversation, FORMATS_FICHIER_CHAT, LectureTableau, LigneAProbleme, MasseProposee, MessageChat, OrigineMasse, ProfilColonne, Proposition,
  QuestionTableau, RAISONS_COLONNE, RAISONS_COLONNE_INCERTAINE, SEUIL_PROBLEMES_CHAT, SourceMasse,
} from '../src/index.ts'

// UX-E13-L5 : le contrat du domaine d'une masse depuis une source libre. Aucune cellule dans ces types ; les comptes sont ceux des lignes ; un fichier n'existe
// qu'au-delà du seuil de 5 décisions.

const T = '2026-12-08T10:00:00.000Z'

const profil = (surcharge: object = {}) => ({
  rang: 1, entete: 'Montant', genre: 'entier', remplies: 40, distinctes: 38, motif: null, chiffresMedian: 6, longueurMediane: 6, lisibles: [{ champ: 'coutBuild', part: 97 }], sensible: false, masquee: false, ...surcharge,
})
const colonne = (surcharge: object = {}) => ({ rang: 2, entete: 'Montant', role: 'champ', champ: 'coutBuild', etat: 'sure', raison: null, ...surcharge })

describe('profil et correspondance d\'une colonne', () => {
  it('un profil ne porte que des comptes, des parts et des codes : aucune cellule, aucun champ de plus', () => {
    expect(ProfilColonne.safeParse(profil()).success).toBe(true)
    expect(ProfilColonne.safeParse(profil({ cellules: ['1 200'] })).success).toBe(false)
    expect(ProfilColonne.safeParse(profil({ entete: 'x'.repeat(61) })).success).toBe(false)
    expect(ProfilColonne.safeParse(profil({ rang: 150 })).success).toBe(true)
    expect(ProfilColonne.safeParse(profil({ rang: 151 })).success).toBe(false)
    expect(ProfilColonne.safeParse(profil({ motif: 'courriel', sensible: true })).success).toBe(true)
    expect(ProfilColonne.safeParse(profil({ lisibles: [{ champ: 'c', part: 101 }] })).success).toBe(false)
  })
  it('une colonne sûre n\'a pas de raison ; une incertaine ou refusée en a une, de sa catégorie', () => {
    expect(CorrespondanceColonne.safeParse(colonne()).success).toBe(true)
    expect(CorrespondanceColonne.safeParse(colonne({ raison: 'unite_contradictoire' })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ etat: 'incertaine' })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ etat: 'incertaine', raison: 'unite_contradictoire' })).success).toBe(true)
    expect(CorrespondanceColonne.safeParse(colonne({ etat: 'incertaine', raison: 'colonne_sensible' })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ role: 'ignoree', champ: null, etat: 'refusee', raison: 'colonne_sensible' })).success).toBe(true)
    expect(CorrespondanceColonne.safeParse(colonne({ role: 'ignoree', champ: null, etat: 'refusee', raison: 'unite_contradictoire' })).success).toBe(false)
  })
  it('une colonne refusée est toujours non utilisée ; un champ n\'existe que pour le rôle `champ`', () => {
    expect(CorrespondanceColonne.safeParse(colonne({ etat: 'refusee', raison: 'colonne_masquee' })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ champ: null })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ role: 'identifiant' })).success).toBe(false)
    expect(CorrespondanceColonne.safeParse(colonne({ role: 'identifiant', champ: null })).success).toBe(true)
  })
  it('les raisons incertaines sont une partie des raisons de colonne', () => {
    for (const r of RAISONS_COLONNE_INCERTAINE) expect(RAISONS_COLONNE).toContain(r)
  })
})

describe('questions directes et tableau lu', () => {
  const choix = (...cles: string[]) => cles.map((cle) => ({ cle }))
  const question = (surcharge: object = {}) => ({
    id: 'QST-1', nature: 'colonne', code: 'unite_contradictoire', colonne: 2, entete: 'Montant', ligne: null, champ: 'coutBuild', brut: null, choix: choix('euros', 'milliers_euros', 'ne_pas_utiliser'), reponse: null, ...surcharge,
  })
  it('une question de colonne vise une colonne et porte des choix posés par le code ; la réponse en fait partie', () => {
    expect(QuestionTableau.safeParse(question()).success).toBe(true)
    expect(QuestionTableau.safeParse(question({ reponse: 'euros' })).success).toBe(true)
    expect(QuestionTableau.safeParse(question({ reponse: 'dollars' })).success).toBe(false)
    expect(QuestionTableau.safeParse(question({ colonne: null })).success).toBe(false)
    expect(QuestionTableau.safeParse(question({ colonne: null, code: 'type_a_confirmer', choix: choix('application', 'initiative') })).success).toBe(true)
    expect(QuestionTableau.safeParse(question({ choix: choix('euros') })).success).toBe(false)
    expect(QuestionTableau.safeParse(question({ choix: choix('euros', 'euros') })).success).toBe(false)
    expect(QuestionTableau.safeParse(question({ choix: choix(...Array.from({ length: 9 }, (_, i) => `c${String(i)}`)) })).success).toBe(false)
  })
  it('une question de ligne porte un code de problème de ligne et un rang ; un candidat a son objet et son titre ensemble', () => {
    const ligne = question({ nature: 'ligne', code: 'nom_ambigu', colonne: null, entete: null, ligne: 37, champ: null, brut: 'Passerelle API', choix: [{ cle: 'INI-021', objet: 'INI-021', titre: 'Passerelle API' }, { cle: 'INI-034', objet: 'INI-034', titre: 'Passerelle API v2' }, { cle: 'ignorer_ligne' }] })
    expect(QuestionTableau.safeParse(ligne).success).toBe(true)
    expect(QuestionTableau.safeParse({ ...ligne, ligne: null }).success).toBe(false)
    expect(QuestionTableau.safeParse({ ...ligne, code: 'unite_contradictoire' }).success).toBe(false)
    expect(QuestionTableau.safeParse({ ...ligne, choix: [{ cle: 'INI-021', objet: 'INI-021' }, { cle: 'ignorer_ligne' }] }).success).toBe(false)
    // Une valeur inconnue passe par la correspondance de L2, pas par une question directe.
    expect(QuestionTableau.safeParse({ ...ligne, code: 'valeur_inconnue' }).success).toBe(false)
  })
  const lecture = (surcharge: object = {}) => ({
    id: 'TAB-1', genre: 'document', fichier: 'F1', message: null, nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative', empreinte: 'e'.repeat(16), lignes: 214,
    profils: [profil()], colonnes: [colonne()], questions: [], depuisArbitrage: false, modele: 'modele-analyse', versionPrompt: '1', creeLe: T, ...surcharge,
  })
  it('un tableau lu n\'a aucune cellule ; au plus 5 questions en attente ; un fichier d\'arbitrage n\'appelle pas le modèle', () => {
    expect(LectureTableau.safeParse(lecture()).success).toBe(true)
    expect(LectureTableau.safeParse(lecture({ cellules: [['a']] })).success).toBe(false)
    expect(LectureTableau.safeParse(lecture({ lignes: 2001 })).success).toBe(false)
    const q = (n: number) => QuestionTableau.parse({ id: `QST-${String(n)}`, nature: 'colonne', code: 'unite_contradictoire', colonne: n, entete: 'M', ligne: null, champ: 'coutBuild', brut: null, choix: choix('euros', 'ne_pas_utiliser'), reponse: null })
    expect(LectureTableau.safeParse(lecture({ questions: [1, 2, 3, 4, 5].map(q) })).success).toBe(true)
    expect(LectureTableau.safeParse(lecture({ questions: [1, 2, 3, 4, 5, 6].map(q) })).success).toBe(false)
    expect(LectureTableau.safeParse(lecture({ depuisArbitrage: true })).success).toBe(false)
    expect(LectureTableau.safeParse(lecture({ depuisArbitrage: true, modele: null, versionPrompt: null })).success).toBe(true)
    expect(LectureTableau.safeParse(lecture({ type: null })).success).toBe(true)
  })
  it('la conversation range au plus 10 tableaux ; une conversation d\'avant n\'en a aucun', () => {
    const base = { id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 't', creeLe: T, modifieLe: T, enCours: null, messages: [], fichiers: [] }
    expect(Conversation.parse(base).tableaux).toEqual([])
    const tab = (n: number) => lecture({ id: `TAB-${String(n)}` })
    expect(Conversation.safeParse({ ...base, tableaux: Array.from({ length: 10 }, (_, i) => tab(i + 1)) }).success).toBe(true)
    expect(Conversation.safeParse({ ...base, tableaux: Array.from({ length: 11 }, (_, i) => tab(i + 1)) }).success).toBe(false)
  })
  it('le bloc `question_tableau` ne porte que le renvoi ; un message qui porte un tableau est marqué', () => {
    expect(BlocChat.safeParse({ type: 'question_tableau', lecture: 'TAB-1', question: 'QST-1' }).success).toBe(true)
    expect(BlocChat.safeParse({ type: 'question_tableau', lecture: 'TAB-1', question: 'QST-1', texte: 'x' }).success).toBe(false)
    expect(BlocChat.safeParse({ type: 'question_tableau', lecture: 'tab', question: 'QST-1' }).success).toBe(false)
    expect(MessageChat.parse({ role: 'utilisateur', date: T, texte: 'x' })).toMatchObject({ tableau: null })
    expect(MessageChat.parse({ role: 'utilisateur', date: T, texte: 'x', tableau: 'TAB-2' })).toMatchObject({ tableau: 'TAB-2' })
  })
  it('le csv est un format de fichier du chat', () => {
    expect(FORMATS_FICHIER_CHAT).toContain('csv')
  })
})

describe('masse depuis une source (D1, D2, D4, D6, D7 de L5)', () => {
  const ligneSure = (n: number, surcharge: object = {}) => ({
    cible: `INI-${String(100 + n)}`, rang: 10 + n, titre: `Initiative ${String(n)}`, empreinte: 'emp', issue: 'modifiee', raison: null, motif: null, champ: null,
    valeurs: [{ champ: 'coutBuild', avant: { genre: 'montant', euros: 1000 }, apres: { genre: 'montant', euros: 2000 } }], cibles: [{ champ: 'coutBuild', valeur: 2000 }], bilan: null, ...surcharge,
  })
  const aProbleme = (n: number, surcharge: object = {}) => ({
    rang: 200 + n, cible: null, libelle: `Passerelle ${String(n)}`, probleme: 'nom_ambigu', champ: null, brut: null, candidats: [], valeurs: [{ champ: 'coutBuild', valeur: 2000 }], ...surcharge,
  })
  const comptes = (surcharge: object = {}) => ({ lues: 4, sures: 2, problemes: 1, decisions: 1, nonModifiables: 0, inchangees: 0, sansCorrespondance: 1, colonnesUtilisees: 1, colonnesIncertainesIgnorees: 0, ...surcharge })
  const source = (surcharge: object = {}) => ({
    lecture: 'TAB-1', genre: 'document', fichier: 'F1', nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative', colonnes: [colonne()],
    aProbleme: [aProbleme(1), aProbleme(2, { probleme: null, libelle: 'Inconnue' })], comptes: comptes(), arbitrage: 'chat', depuisArbitrage: false, ...surcharge,
  })
  const masse = (src: object = source(), surcharge: object = {}) => ({
    origine: { genre: 'source', source: src }, lignes: [ligneSure(1), ligneSure(2)], comptes: { lignes: 2, modifiees: 2, inchangees: 0, refusees: 0 }, alertes: [], infos: [], ...surcharge,
  })

  it('une source est une origine de masse ; le schéma d\'une ligne à problème est strict et ne porte que des colonnes retenues', () => {
    expect(OrigineMasse.safeParse(masse().origine).success).toBe(true)
    expect(MasseProposee.safeParse(masse()).success).toBe(true)
    expect(LigneAProbleme.safeParse(aProbleme(1)).success).toBe(true)
    expect(LigneAProbleme.safeParse(aProbleme(1, { ligne: ['une cellule'] })).success).toBe(false)
    expect(LigneAProbleme.safeParse(aProbleme(1, { brut: 'x'.repeat(121) })).success).toBe(false)
    expect(LigneAProbleme.safeParse(aProbleme(1, { candidats: Array.from({ length: 4 }, (_, i) => ({ id: `INI-00${String(i + 1)}`, titre: 't' })) })).success).toBe(false)
    expect(LigneAProbleme.safeParse(aProbleme(1, { valeurs: Array.from({ length: 13 }, (_, i) => ({ champ: `c${String(i)}`, valeur: 1 })) })).success).toBe(false)
    expect(LigneAProbleme.parse(aProbleme(1))).toMatchObject({ decision: null, correspondance: null })
  })
  it('un tableau collé ou un document, jamais la Qualification', () => {
    expect(SourceMasse.safeParse(source({ genre: 'texte_colle', fichier: null, nom: null, feuille: null })).success).toBe(true)
    expect(SourceMasse.safeParse(source({ genre: 'qualification' })).success).toBe(false)
  })
  it('D6 : chaque ligne d\'une source porte son rang (nul refusé) ; D4 : zéro ligne sûre est admis', () => {
    expect(MasseProposee.safeParse(masse(source(), { lignes: [ligneSure(1, { rang: null }), ligneSure(2)] })).success).toBe(false)
    const sansLigne = source({ aProbleme: [aProbleme(1)], comptes: comptes({ lues: 1, sures: 0, sansCorrespondance: 0 }) })
    expect(MasseProposee.safeParse(masse(sansLigne, { lignes: [], comptes: { lignes: 0, modifiees: 0, inchangees: 0, refusees: 0 } })).success).toBe(true)
  })
  it('D7 : une ligne de source refusée peut l\'être pour `valeur_refusee` ou `valeur_illisible` ; jusqu\'à 12 champs par ligne', () => {
    const refus = (raison: string) => ligneSure(2, { issue: 'refusee', raison, champ: 'coutBuild', valeurs: [], cibles: [] })
    for (const raison of ['valeur_refusee', 'valeur_illisible']) {
      const m = masse(source({ comptes: comptes({ sures: 1, nonModifiables: 1 }) }), { lignes: [ligneSure(1), refus(raison)], comptes: { lignes: 2, modifiees: 1, inchangees: 0, refusees: 1 } })
      expect(MasseProposee.safeParse(m).success).toBe(true)
    }
    const douze = Array.from({ length: 12 }, (_, i) => ({ champ: `c${String(i)}`, avant: { genre: 'vide' }, apres: { genre: 'code', code: 'x' } }))
    const cibles = Array.from({ length: 12 }, (_, i) => ({ champ: `c${String(i)}`, valeur: 'x' }))
    expect(MasseProposee.safeParse(masse(source(), { lignes: [ligneSure(1, { valeurs: douze, cibles }), ligneSure(2)] })).success).toBe(true)
  })
  it('les comptes de la source sont ceux des lignes et des lignes à arbitrer : le client ne somme jamais', () => {
    expect(MasseProposee.safeParse(masse(source({ comptes: comptes({ sures: 3 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(source({ comptes: comptes({ problemes: 2 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(source({ comptes: comptes({ sansCorrespondance: 0 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(source({ comptes: comptes({ lues: 5 }) }))).success).toBe(false)
    // Les lignes non modifiables et inchangées comptent dans les lues.
    const m = masse(source({ comptes: comptes({ lues: 5, sures: 1, inchangees: 1, nonModifiables: 1 }) }), {
      lignes: [ligneSure(1), ligneSure(2, { issue: 'inchangee', motif: 'deja_a_cette_valeur', valeurs: [], cibles: [] }), ligneSure(3, { issue: 'refusee', raison: 'non_autorise', champ: 'coutBuild', valeurs: [], cibles: [] })],
      comptes: { lignes: 3, modifiees: 1, inchangees: 1, refusees: 1 },
    })
    expect(MasseProposee.safeParse(m).success).toBe(true)
  })
  it('le fichier d\'arbitrage n\'existe qu\'au-delà de 5 décisions, jamais deux fois, et jamais vide', () => {
    expect(SEUIL_PROBLEMES_CHAT).toBe(5)
    const fichier = (surcharge: object = {}) => source({ arbitrage: 'fichier', comptes: comptes({ decisions: 6, lignesFichier: 2 }), ...surcharge })
    expect(MasseProposee.safeParse(masse(fichier())).success).toBe(true)
    // Le nombre de lignes du fichier est servi et vérifié : c'est celui des lignes à arbitrer, jamais une somme du client.
    expect(MasseProposee.safeParse(masse(fichier({ comptes: comptes({ decisions: 6, lignesFichier: 1 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(fichier({ comptes: comptes({ decisions: 5, lignesFichier: 2 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(source({ arbitrage: 'chat', comptes: comptes({ decisions: 6 }) }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(fichier({ depuisArbitrage: true }))).success).toBe(false)
    expect(MasseProposee.safeParse(masse(fichier({ aProbleme: [], comptes: comptes({ decisions: 6, problemes: 0, sansCorrespondance: 0, lues: 2, lignesFichier: 0 }) }))).success).toBe(false)
  })
  it('une proposition porte une masse de source comme tout autre masse : rien d\'autre', () => {
    const p = { id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: T, statut: 'en_attente', fondeeSurDonnees: true, objets: [], synthese: [], masse: masse() }
    expect(Proposition.safeParse(p).success).toBe(true)
    expect(Proposition.safeParse({ ...p, masse: null }).success).toBe(false)
  })
  it('la règle du segment demeure : un segment vide, rangé ou à quatre champs reste refusé', () => {
    const segment = { genre: 'segment', segment: { origine: 'page', type: 'initiative', statut: null, filtres: {} }, consigne: [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }] }
    const l = ligneSure(1, { rang: 4, valeurs: [], cibles: [], issue: 'inchangee', motif: 'sans_valeur' })
    expect(MasseProposee.safeParse({ origine: segment, lignes: [l], comptes: { lignes: 1, modifiees: 0, inchangees: 1, refusees: 0 }, alertes: [], infos: [] }).success).toBe(false)
  })
})
