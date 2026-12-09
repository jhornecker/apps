import { describe, expect, it } from 'vitest'
import { AppuiSaisie, BilanEtape, BilanLigneMasse, BlocChat, ChoixCorrespondance, ComptesMasse, Conversation, LigneMasse, MasseProposee, OrigineMasse, CorrespondanceValeur, ConvId, FichierChat, FORMATS_FICHIER_CHAT, LectureSource, LigneSaisie, MessageChat, ModificationProposee, ObjetPropose, Proposition, RepereSource, SourceSaisie, ValeurAffichee, ValeurSaisie } from '../src/index.ts'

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

describe('Remplir depuis une source (UX-E13-L3, F06, F07)', () => {
  const extrait = { extrait: 'démarrera au troisième trimestre 2027', repere: { genre: 'message' } }
  const appui = { extraits: [extrait], motif: null, remplace: true }
  const ligne = { champ: 'demarrage', avant: { genre: 'vide' }, apres: { genre: 'trimestre', trimestre: '2027-T3' }, derive: false }
  const modification = { cible: 'INI-006', type: 'initiative', titre: 'T', empreinte: 'e', changements: [{ champ: 'demarrage', valeur: '2027-T3' }], lignes: [ligne], alertes: [], infos: [] }
  const source = { lecture: 'SRC-1', genre: 'document', fichier: 'F1', nom: 'CR comité.docx', nonTrouves: ['porteur'], ecartees: [{ champ: 'priorite', raison: 'champ_hors_cible' }], contradictions: [] }
  const lecture = {
    id: 'SRC-1', usage: 'remplir_source', objet: 'INI-006', type: 'initiative', genre: 'document', fichier: 'F1', message: null, nom: 'CR comité.docx', empreinte: 'abc', champs: ['demarrage'], demandes: [],
    retenues: [{ champ: 'demarrage', valeur: '2027-T3', motif: null, extraits: [extrait] }], ecartees: [], contradictions: [], modele: 'm', versionPrompt: '1', creeLe: base.creeLe,
  }

  it('une conversation d\'avant L3 se relit : lectures vides, source nulle, appui nul', () => {
    expect(Conversation.parse(base).lectures).toEqual([])
    expect(LigneSaisie.parse(ligne).appui).toBeNull()
    expect(ModificationProposee.parse(modification).source).toBeNull()
  })
  it('txt est un format de fichier du chat', () => {
    expect(FORMATS_FICHIER_CHAT).toContain('txt')
    expect(FichierChat.safeParse({ id: 'F1', nom: 'a.txt', format: 'txt', taille: 3, caracteres: 3, passages: [{ repere: '§ 1', texte: 'abc' }], deposeLe: base.creeLe }).success).toBe(true)
  })
  it('RepereSource : une question inconnue est refusée', () => {
    expect(RepereSource.safeParse({ genre: 'question', question: 'contraintes', validee: false }).success).toBe(true)
    expect(RepereSource.safeParse({ genre: 'question', question: 'inconnue', validee: false }).success).toBe(false)
    expect(RepereSource.safeParse({ genre: 'passage', repere: 'diapositive 3' }).success).toBe(true)
    expect(RepereSource.safeParse({ genre: 'message', repere: 'x' }).success).toBe(false)
  })
  it('AppuiSaisie : sans extrait refusé, au plus trois extraits de 200 caractères', () => {
    expect(AppuiSaisie.safeParse(appui).success).toBe(true)
    expect(AppuiSaisie.safeParse({ ...appui, extraits: [] }).success).toBe(false)
    expect(AppuiSaisie.safeParse({ ...appui, extraits: [extrait, extrait, extrait, extrait] }).success).toBe(false)
    expect(AppuiSaisie.safeParse({ ...appui, extraits: [{ ...extrait, extrait: 'x'.repeat(201) }] }).success).toBe(false)
    expect(AppuiSaisie.safeParse({ ...appui, motif: '' }).success).toBe(false)
  })
  it('une ligne et une modification portent leur appui et leur source', () => {
    expect(LigneSaisie.parse({ ...ligne, appui }).appui).toEqual(appui)
    expect(ModificationProposee.parse({ ...modification, source }).source).toMatchObject({ lecture: 'SRC-1', genre: 'document', nom: 'CR comité.docx' })
    expect(SourceSaisie.safeParse({ ...source, ecartees: [{ champ: 'x', raison: 'inconnue' }] }).success).toBe(false)
    expect(SourceSaisie.safeParse({ ...source, contradictions: [{ champ: 'echeance', extraits: [extrait] }] }).success).toBe(false)
    expect(SourceSaisie.safeParse({ ...source, extra: 1 }).success).toBe(false)
  })
  it('LectureSource : stricte, 20 lectures par conversation', () => {
    expect(LectureSource.safeParse(lecture).success).toBe(true)
    expect(LectureSource.safeParse({ ...lecture, id: 'SRC-x' }).success).toBe(false)
    expect(LectureSource.safeParse({ ...lecture, texte: 'la source' }).success).toBe(false)
    expect(Conversation.safeParse({ ...base, lectures: [lecture] }).success).toBe(true)
    expect(Conversation.safeParse({ ...base, lectures: Array.from({ length: 21 }, () => lecture) }).success).toBe(false)
  })
  it('ValeurSaisie descend dans le domaine : texte, liste, sous-enveloppes, run', () => {
    for (const v of ['2027-T3', 4, true, null, ['a', 'b'], [{ montant: '300 k', nature: 'capex' }], { annuel: 50_000 }]) expect(ValeurSaisie.safeParse(v).success).toBe(true)
    expect(ValeurSaisie.safeParse({ inconnu: 1 }).success).toBe(false)
  })
})

describe('masse par segment (UX-E13-L4, F08, D1 à D7 de L5)', () => {
  const T = '2026-12-08T10:00:00.000Z'
  const valeur = (champ: string) => ({ champ, avant: { genre: 'code', code: 'p3' }, apres: { genre: 'code', code: 'p2' } })
  const ligneMasse = (cible: string, surcharge: object = {}) => ({
    cible, rang: null, titre: `Initiative ${cible}`, empreinte: 'emp', issue: 'modifiee', raison: null, motif: null, champ: null,
    valeurs: [valeur('priorite')], cibles: [{ champ: 'priorite', valeur: 'p2' }], bilan: null, ...surcharge,
  })
  const consigne = { champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }
  const origine = { genre: 'segment', segment: { origine: 'page', type: 'initiative', statut: null, filtres: { portefeuille: 'digital' } }, consigne: [consigne] }
  const masse = (surcharge: object = {}) => ({
    origine, lignes: [ligneMasse('INI-101'), ligneMasse('INI-102', { issue: 'inchangee', motif: 'deja_a_cette_valeur', valeurs: [], cibles: [] })],
    comptes: { lignes: 2, modifiees: 1, inchangees: 1, refusees: 0 }, alertes: [], infos: [], ...surcharge,
  })
  const proposition = (surcharge: object = {}) => ({ id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: T, statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [], masse: masse(), ...surcharge })

  it('une proposition d\'avant se relit : `masse` vaut null', () => {
    const p = Proposition.parse({ ...proposition(), masse: undefined, objets: [{ cle: 'o1', type: 'gap', champs: { titre: 'T' }, liens: [], fichiers: [] }] })
    expect(p.masse).toBeNull()
  })
  it('une proposition porte exactement un des quatre : la masse refuse des objets, une collecte et une modification', () => {
    expect(Proposition.safeParse(proposition()).success).toBe(true)
    expect(Proposition.parse(proposition()).masse?.traitees).toBe(0)
    expect(Proposition.parse(proposition()).masse?.bilan).toBeNull()
    expect(Proposition.safeParse(proposition({ objets: [{ cle: 'o1', type: 'gap', champs: { titre: 'T' }, liens: [], fichiers: [] }] })).success).toBe(false)
    expect(Proposition.safeParse(proposition({ collecte: { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } } })).success).toBe(false)
    expect(Proposition.safeParse(proposition({ masse: null })).success).toBe(false)
  })
  it('des préalables sont admis avec une masse (valeur créée pour tout un segment), refusés avec une collecte', () => {
    const prealable = { genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }
    expect(Proposition.safeParse(proposition({ prealables: [prealable] })).success).toBe(true)
    expect(Proposition.safeParse(proposition({ masse: null, objets: [], collecte: { fichier: 'F1', comptes: { cree: 1, mis_a_jour: 0, inchange: 0, erreur: 0 } }, prealables: [prealable] })).success).toBe(false)
  })
  it('D2 : une ligne porte 12 valeurs, pas 13', () => {
    const douze = Array.from({ length: 12 }, (_, i) => valeur(`champ${String(i)}`))
    const cibles = Array.from({ length: 12 }, (_, i) => ({ champ: `champ${String(i)}`, valeur: 'x' }))
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { valeurs: douze, cibles })).success).toBe(true)
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { valeurs: [...douze, valeur('de_trop')], cibles })).success).toBe(false)
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { valeurs: douze, cibles: [...cibles, { champ: 'de_trop', valeur: 'x' }] })).success).toBe(false)
  })
  it('D6 : `rang` absent vaut null, borné de 1 à 5 100', () => {
    const sansRang = Object.fromEntries(Object.entries(ligneMasse('INI-101')).filter(([k]) => k !== 'rang'))
    expect(LigneMasse.parse(sansRang).rang).toBeNull()
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { rang: 0 })).success).toBe(false)
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { rang: 5101 })).success).toBe(false)
    expect(LigneMasse.safeParse(ligneMasse('INI-101', { rang: 12 })).success).toBe(true)
  })
  it('D7 : les raisons `valeur_refusee` et `valeur_illisible` existent, mais un segment ne les produit pas', () => {
    for (const raison of ['valeur_refusee', 'valeur_illisible']) {
      const refusee = ligneMasse('INI-103', { issue: 'refusee', raison, champ: 'priorite', valeurs: [], cibles: [] })
      expect(LigneMasse.safeParse(refusee).success).toBe(true)
      expect(MasseProposee.safeParse(masse({ lignes: [refusee], comptes: { lignes: 1, modifiees: 0, inchangees: 0, refusees: 1 } })).success).toBe(false)
    }
    const refus = ligneMasse('INI-103', { issue: 'refusee', raison: 'statut_final', champ: 'priorite', valeurs: [], cibles: [] })
    expect(MasseProposee.safeParse(masse({ lignes: [refus], comptes: { lignes: 1, modifiees: 0, inchangees: 0, refusees: 1 } })).success).toBe(true)
    expect(LigneMasse.safeParse(ligneMasse('INI-103', { issue: 'refusee', raison: 'inconnue' })).success).toBe(false)
  })
  it('D4 : `ComptesMasse.lignes` vaut 0 pour le schéma ; un segment vide est refusé par la règle croisée', () => {
    expect(ComptesMasse.safeParse({ lignes: 0, modifiees: 0, inchangees: 0, refusees: 0 }).success).toBe(true)
    expect(ComptesMasse.safeParse({ lignes: 2001, modifiees: 0, inchangees: 0, refusees: 0 }).success).toBe(false)
    expect(MasseProposee.safeParse(masse({ lignes: [], comptes: { lignes: 0, modifiees: 0, inchangees: 0, refusees: 0 } })).success).toBe(false)
  })
  it('un segment : 3 champs au plus par ligne, aucun rang ; les comptes sont ceux des lignes', () => {
    const quatre = ['a', 'b', 'c', 'd'].map(valeur)
    expect(MasseProposee.safeParse(masse({ lignes: [ligneMasse('INI-101', { valeurs: quatre })], comptes: { lignes: 1, modifiees: 1, inchangees: 0, refusees: 0 } })).success).toBe(false)
    expect(MasseProposee.safeParse(masse({ lignes: [ligneMasse('INI-101', { rang: 3 })], comptes: { lignes: 1, modifiees: 1, inchangees: 0, refusees: 0 } })).success).toBe(false)
    expect(MasseProposee.safeParse(masse({ comptes: { lignes: 3, modifiees: 1, inchangees: 1, refusees: 0 } })).success).toBe(false)
    expect(MasseProposee.safeParse(masse({ comptes: { lignes: 2, modifiees: 2, inchangees: 0, refusees: 0 } })).success).toBe(false)
  })
  it('D1 : l\'origine est une union ; un genre inconnu, une consigne vide ou de quatre champs sont refusés', () => {
    expect(OrigineMasse.safeParse(origine).success).toBe(true)
    expect(OrigineMasse.safeParse({ ...origine, genre: 'source' }).success).toBe(false)
    expect(OrigineMasse.safeParse({ ...origine, consigne: [] }).success).toBe(false)
    expect(OrigineMasse.safeParse({ ...origine, consigne: [consigne, consigne, consigne, consigne] }).success).toBe(false)
    expect(OrigineMasse.safeParse({ ...origine, segment: { ...origine.segment, type: 'lot' } }).success).toBe(false)
    expect(OrigineMasse.safeParse({ ...origine, segment: { ...origine.segment, origine: 'tableau' } }).success).toBe(false)
  })
  it('le bilan d\'une ligne dit son statut (conflit, non tentée…) ; le bilan de la masse ses six comptes', () => {
    for (const statut of ['appliquee', 'inchangee', 'conflit', 'echec', 'non_tentee']) expect(BilanLigneMasse.safeParse({ statut, etapes: [], erreur: null }).success).toBe(true)
    expect(BilanLigneMasse.safeParse({ statut: 'annulee', etapes: [], erreur: null }).success).toBe(false)
    const bilan = { appliquees: 8, inchangees: 0, conflits: 1, echecs: 0, nonTentees: 0, refusees: 1, nonAppliquees: 1, creees: 0, liensCrees: 0 }
    expect(MasseProposee.parse(masse({ bilan })).bilan).toEqual(bilan)
    expect(MasseProposee.safeParse(masse({ bilan: { ...bilan, extra: 1 } })).success).toBe(false)
  })
  it('une masse de 2 000 lignes est admise, 2 001 refusée', () => {
    const lignes = (n: number) => Array.from({ length: n }, (_, i) => ligneMasse(`INI-${String(i + 1).padStart(4, '0')}`))
    expect(MasseProposee.safeParse(masse({ lignes: lignes(2000), comptes: { lignes: 2000, modifiees: 2000, inchangees: 0, refusees: 0 } })).success).toBe(true)
    expect(MasseProposee.safeParse(masse({ lignes: lignes(2001), comptes: { lignes: 2000, modifiees: 2000, inchangees: 0, refusees: 0 } })).success).toBe(false)
  })
})
