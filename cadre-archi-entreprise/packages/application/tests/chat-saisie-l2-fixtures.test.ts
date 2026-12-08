import { Conversation, CorrespondanceValeur, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L2 : données des tests front (`packages/front/tests/socle/saisie-l2-fixtures.ts`, `-u` régénère).
// Au contrat, les vues sont construites par `vueProposition` (via `lireConversation`) sur des objets validés par zod ; à la jonction, elles
// viennent des use cases réels (le fichier est alors régénéré).

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const CONV = 'CNV-0123456789ab'
const jeton = (n: number): string => String(n % 10).repeat(48)

const code = (c: string) => ({ genre: 'code', code: c })
const vide = { genre: 'vide' }
const texte = (t: string) => ({ genre: 'texte', texte: t })
const ligne = (champ: string, apres: object, derive = false, note: object | null = null) => ({ champ, avant: vide, apres, derive, note })
const ref = (id: string, titre: string | null) => ({ genre: 'reference', id, titre })
const signal = (c: string, parametres: Record<string, string | number> = {}) => ({ code: c, parametres })

// --- Correspondances (F04) ----------------------------------------------------------------------------------------

const exist = (...codes: [string, number | null][]) => codes.map(([code, nombre]) => ({ code, nombre }))
const PORTEFEUILLES = exist(['data', 4], ['finance', 4], ['logistique', 3], ['socle', 5])
const CREATION = { type: 'initiative', id: null, titre: 'Portail revendeurs' }
const MODIFICATION = { type: 'initiative', id: 'INI-007', titre: 'Entrepôt de données cloud' }
const corr = (n: number, surcharge: object) =>
  CorrespondanceValeur.parse({
    id: `COR-${String(n)}`, type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: CREATION, proche: null, existantes: PORTEFEUILLES,
    creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' }, occurrences: 1, statut: 'en_attente', choix: null, creeLe: T, ...surcharge,
  })
const douze = exist(['achats', 2], ['commerce', 6], ['data', 4], ['finance', 4], ['juridique', 1], ['logistique', 3], ['production', 3], ['qualite', 1], ['rh', 2], ['securite', 0], ['socle', 5], ['support', 2])
const correspondances = [
  corr(1, {}),
  corr(2, { objet: MODIFICATION, creation: { possible: false, raison: 'non_autorise', code: null, libelle: null } }),
  corr(3, { champ: 'origine', parametre: 'origines', brut: 'Comité de direction', objet: MODIFICATION, existantes: exist(['demande_metier', 3], ['revue_strategique', 2]), creation: { possible: false, raison: 'sans_commande', code: null, libelle: null } }),
  corr(4, { type: 'application', champ: 'criticite', brut: 'très haute', famille: 'fixe', parametre: null, objet: { type: 'application', id: 'APP-004', titre: 'Gestion des contrats' }, proche: 'haute', existantes: exist(['haute', null], ['basse', null], ['moyenne', null]), creation: null }),
  corr(5, { statut: 'retenue', choix: { genre: 'existante', code: 'socle' } }),
  corr(6, { statut: 'retenue', choix: { genre: 'creer' } }),
  corr(7, { brut: 'RH', statut: 'refusee', choix: { genre: 'aucune' } }),
  corr(8, { statut: 'remplacee' }),
  corr(9, { existantes: douze }),
  corr(10, { brut: 'Data platform', objet: MODIFICATION, proche: 'data', existantes: exist(['data', 4], ['finance', 4], ['logistique', 3], ['socle', 5]) }),
]

// --- Créations (F05) ------------------------------------------------------------------------------------------------

const objet = (cle: string, type: string, champs: object) => ({ cle, type, champs, liens: [], fichiers: [] })
const creation = (objets: object[], bilan: object[] = []) => ({ objets, complements: [], bilan })
const bilan = (...etapes: [string, string, object | null][]) => etapes.map(([commande, statut, erreur]) => ({ commande, statut, erreur }))
const propositionCreation = (n: number, o: object, surcharge: object = {}) =>
  Proposition.parse({
    id: `PRO-${String(n)}`, jeton: jeton(n), creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: false, synthese: [], resultat: [], erreur: null, prealables: [], ...surcharge,
    objets: [o],
  })
const statut = ligne('statut', code('ouverte'), true)
const titre = (t: string) => ligne('titre', texte(t))
const identifiant = signal('identifiant_a_la_creation')
const vides = signal('autres_champs_vides')
const nonBloquante = signal('alerte_non_bloquante_creation')

const nc = {
  objet: objet('o1', 'nc', { titre: 'Chiffrement des sauvegardes', regle: 'REG-INT-03', concerne: 'INI-004', gravite: 'majeure', source: 'revue' }),
  carte: {
    cle: 'o1', type: 'nc', titre: 'Chiffrement des sauvegardes',
    lignes: [titre('Chiffrement des sauvegardes'), ligne('gravite', code('majeure')), ligne('concerne', ref('INI-004', 'Facturation électronique')), ligne('source', code('revue')), statut],
    liens: [{ type: 'regle', cible: 'REG-INT-03', titre: 'Chiffrement au repos' }], alertes: [], infos: [signal('valeur_du_contexte', { champ: 'concerne' }), identifiant, vides],
  },
}
const portail = (champs: object, carte: object) => ({
  objet: objet('o1', 'initiative', { titre: 'Portail revendeurs', categorie: 'evolution', ...champs }),
  carte: { cle: 'o1', type: 'initiative', titre: 'Portail revendeurs', liens: [], alertes: [], infos: [identifiant, vides], ...carte },
})
const brouillon = [ligne('statut', code('brouillon'), true), ligne('porteur', texte('a.durand'), true)]
const doublon = portail({ portefeuille: 'finance' }, { lignes: [titre('Portail revendeurs'), ligne('categorie', code('evolution')), ligne('portefeuille', code('finance')), ...brouillon], alertes: [signal('titre_existant', { id: 'INI-002', statut: 'brouillon', portefeuille: 'Data' })], infos: [identifiant, nonBloquante, vides] })
const complement = portail({ portefeuille: 'socle', priorite: 'p1' }, {
  lignes: [titre('Portail revendeurs'), ligne('categorie', code('evolution')), ligne('portefeuille', code('socle')), ligne('priorite', code('p1')), ...brouillon],
  alertes: [signal('plafond_p1_depasse_creation', { portefeuille: 'Socle technique', plafond: 4, nombre: 5 })], infos: [signal('valeur_du_contexte', { champ: 'portefeuille' }), identifiant, nonBloquante, vides],
})
const withComplement = { ...complement, complements: [{ cle: 'o1', changements: [{ champ: 'priorite', valeur: 'p1' }] }] }
const avecPrealable = portail({ portefeuille: 'digital' }, {
  lignes: [titre('Portail revendeurs'), ligne('categorie', code('evolution')), ligne('portefeuille', code('digital'), false, signal('nouveau_portefeuille', { code: 'digital', libelle: 'Digital' })), ...brouillon],
  infos: [signal('portefeuille_a_completer'), identifiant, vides],
})
const choix = portail({ portefeuille: 'socle', priorite: 'p2' }, {
  lignes: [titre('Portail revendeurs'), ligne('categorie', code('evolution')), ligne('portefeuille', code('socle'), false, signal('lu_comme_choix', { brut: 'Infra', code: 'socle' })), ligne('priorite', code('p2')), ...brouillon],
  infos: [signal('plafond_p1_non_concerne', { priorite: 'P2' }), identifiant, vides],
})
const prealable = { genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }

const carte = (c: { objet: object; carte: object }, extra: { complements?: object[]; bilan?: object[] } = {}) => ({ ...creation([c.carte], extra.bilan ?? []), complements: extra.complements ?? [] })
const creations = [
  propositionCreation(1, nc.objet, { creation: carte(nc) }),
  propositionCreation(2, doublon.objet, { creation: carte(doublon) }),
  propositionCreation(3, withComplement.objet, { creation: carte(withComplement, { complements: withComplement.complements }) }),
  propositionCreation(4, avecPrealable.objet, { creation: carte(avecPrealable), prealables: [prealable] }),
  propositionCreation(5, avecPrealable.objet, {
    creation: carte(avecPrealable, { bilan: bilan(['creerPortefeuille', 'appliquee', null]) }), prealables: [prealable], statut: 'executee', resultat: [{ cle: 'o1', id: 'INI-123' }],
  }),
  propositionCreation(6, withComplement.objet, {
    creation: carte(withComplement, { complements: withComplement.complements, bilan: bilan(['definirPriorite', 'echec', { code: 'non_autorise' }]) }), statut: 'echec',
    resultat: [{ cle: 'o1', id: 'INI-123' }], erreur: { code: 'non_autorise', cle: 'o1' },
  }),
  propositionCreation(7, nc.objet, { creation: carte(nc), statut: 'expiree' }),
  propositionCreation(9, choix.objet, { creation: carte(choix) }),
]

// Modification avec préalable (F04) : INI-001 rattachée au portefeuille Digital, créé avec la saisie.
const modificationPrealable = Proposition.parse({
  id: 'PRO-8', jeton: jeton(8), creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [], resultat: [], erreur: null, prealables: [prealable],
  modification: {
    cible: 'INI-001', type: 'initiative', titre: 'Portail self-service distributeurs', empreinte: 'emp-8', changements: [{ champ: 'portefeuille', valeur: 'digital' }],
    lignes: [{ champ: 'portefeuille', avant: code('finance'), apres: code('digital'), derive: false, note: signal('nouveau_portefeuille', { code: 'digital', libelle: 'Digital' }) }],
    alertes: [], infos: [signal('portefeuille_a_completer'), signal('plafond_p1_non_concerne', { priorite: 'P2' })], bilan: [],
  },
})

const message = (role: 'utilisateur' | 'assistant', t: string, plus: object = {}) => ({ role, date: T, texte: t, ...plus })
const conversation = Conversation.parse({
  id: CONV, proprietaire: 'a.durand', titre: 'Crée une initiative Portail revendeurs', creeLe: T, modifieLe: T, enCours: null, fichiers: [],
  messages: [
    message('utilisateur', 'crée une initiative Portail revendeurs au portefeuille Digital', { contexte: { page: 'liste', type: 'initiative', statut: null, filtres: {}, nombre: 11, ignores: [] } }),
    message('assistant', '', { blocs: [{ type: 'correspondance', correspondance: 'COR-1' }] }),
    message('utilisateur', 'Créer le portefeuille « Digital »'),
    message('assistant', 'Je crée le portefeuille Digital, puis l\'initiative Portail revendeurs. Je confirme ?', { blocs: [{ type: 'proposition', proposition: 'PRO-5' }] }),
    message('utilisateur', 'oui'),
    message('assistant', '', { blocs: [{ type: 'resultat', proposition: 'PRO-5' }] }),
  ],
  propositions: [creations[4]], correspondances: [correspondances[5]],
})

describe('données des tests front de L2 (valeurs sans correspondance, création alignée)', () => {
  it('chaque donnée est valide ; une création porte sa carte, une collecte et une modification ne la portent pas', () => {
    expect(correspondances).toHaveLength(10)
    for (const p of creations) expect(p.creation?.objets).toHaveLength(1)
    expect(modificationPrealable.creation).toBeNull()
  })

  it('génère `front/tests/socle/saisie-l2-fixtures.ts` (`-u` régénère)', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const lire = async (c: object) => {
      const cree = await conversations.creer('a.durand', T)
      await conversations.ecrire({ ...(c as Conversation), id: cree.id })
      const v = await cas.lireConversation({ id: cree.id })
      return v.ok ? { ...v.valeur, id: (c as Conversation).id } : null
    }
    const base = { id: CONV, proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, fichiers: [], messages: [] }
    const questions = await lire(Conversation.parse({ ...base, correspondances }))
    const vues = await lire(Conversation.parse({ ...base, propositions: [...creations, modificationPrealable] }))
    const lecture = await lire(conversation)
    const c = questions?.correspondances ?? []
    const p = vues?.propositions ?? []
    const signaux = [...new Set(p.flatMap((x) => [...(x.creation?.objets ?? []), ...(x.modification === null ? [] : [x.modification])].flatMap((o) => [...o.alertes, ...o.infos, ...o.lignes.flatMap((l) => (l.note === null ? [] : [l.note]))].map((s) => s.code))))].sort()
    const exporter = (nom: string, type: string, valeur: unknown): string => `export const ${nom}: ${type} = ${JSON.stringify(valeur, null, 2)}\n`
    const module = [
      '// Généré par packages/application/tests/chat-saisie-l2-fixtures.test.ts (valeurs sans correspondance et création alignée, UX-E13-L2) : ne pas modifier à la main.',
      "import type { ConversationVueApi, CorrespondanceVueApi, PropositionVueApi } from '~/utils/chat'",
      '',
      '/** F04 : portefeuille « Digital » inconnu ; l\'architecte peut le créer (code `digital`). */',
      exporter('correspondanceCreer', 'CorrespondanceVueApi', c[0]),
      '/** F04 : le porteur ne peut pas créer la valeur (raison `non_autorise`) : aucun bouton de création. */',
      exporter('correspondancePorteur', 'CorrespondanceVueApi', c[1]),
      '/** F04 : origine inconnue, aucune commande de création (raison `sans_commande`). */',
      exporter('correspondanceOrigine', 'CorrespondanceVueApi', c[2]),
      '/** F04 : liste fixe, « C\'est bien Haute ? » (valeur la plus proche calculée par le serveur). */',
      exporter('correspondanceFixe', 'CorrespondanceVueApi', c[3]),
      '/** F04 : états retenus (valeur existante, création) et refusé, question remplacée. */',
      exporter('correspondanceRetenueExistante', 'CorrespondanceVueApi', c[4]),
      exporter('correspondanceRetenueCreer', 'CorrespondanceVueApi', c[5]),
      exporter('correspondanceRefusee', 'CorrespondanceVueApi', c[6]),
      exporter('correspondanceRemplacee', 'CorrespondanceVueApi', c[7]),
      '/** F04, cas limite : douze valeurs existantes, le filtre apparaît au-delà de huit. */',
      exporter('correspondanceDouze', 'CorrespondanceVueApi', c[8]),
      '/** F04 : liste paramétrable avec une valeur proche lexicale (D1) : « Data platform » → Data, jamais confirmée par un « oui » tapé. */',
      exporter('correspondanceProcheParametrable', 'CorrespondanceVueApi', c[9]),
      '/** F05 : création d\'une NC sur la fiche INI-004 (défaut du contexte, lien montré). */',
      exporter('creationContexte', 'PropositionVueApi', p[0]),
      '/** F05 : titre déjà pris (alerte `titre_existant`), « Oui, créer quand même ». */',
      exporter('creationDoublon', 'PropositionVueApi', p[1]),
      '/** F05 : priorité P1 en complément, alerte de plafond. */',
      exporter('creationComplement', 'PropositionVueApi', p[2]),
      '/** F04 + F05 : portefeuille créé avec la saisie (préalable), en attente, exécutée, échec partiel, expirée. */',
      exporter('creationPrealable', 'PropositionVueApi', p[3]),
      exporter('creationExecutee', 'PropositionVueApi', p[4]),
      exporter('creationEchecPartiel', 'PropositionVueApi', p[5]),
      exporter('creationExpiree', 'PropositionVueApi', p[6]),
      '/** F05 : création avec un choix retenu (« Infra » lu comme Socle technique, à votre choix), priorité P2 : plafond de P1 non concerné. */',
      exporter('creationChoix', 'PropositionVueApi', p[7]),
      '/** F04 : une modification qui crée aussi un portefeuille (préalable sur la carte de modification). */',
      exporter('modificationPrealable', 'PropositionVueApi', p[8]),
      '/** Conversation relue : message avec la liste, question de correspondance, réponse, carte, « oui », bloc `resultat` d\'une création. */',
      exporter('conversationCreation', 'ConversationVueApi', lecture),
      '/** Codes de signal émis par les fixtures : chacun doit avoir son texte (`chat.modification.signal`). */',
      exporter('SIGNAUX_EMIS', 'readonly string[]', signaux),
    ].join('\n')
    await expect(module).toMatchFileSnapshot('../../front/tests/socle/saisie-l2-fixtures.ts')
  })
})
