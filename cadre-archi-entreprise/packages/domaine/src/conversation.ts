import { z } from 'zod'
import { CampagneId, ObjetId, RegId, TypeObjet } from './id.ts'
import { TYPES_LIEN } from './liens.ts'
import { DateIso, Instant, Trimestre } from './temps.ts'
import { CibleSaisie, CommandePrealable, CommandeSaisie, FamilleListe, TypeSaisie } from './catalogue-saisie.ts'
import { CodeParametre } from './codes.ts'
import { NatureMontant, NatureRun, SourceMontant, DebutRun } from './budget.ts'
import { QUESTIONS_QUALIFICATION } from './objets/initiative.ts'
import { GenreSource } from './historique.ts'
import { ConsigneChamp, TypeMasse } from './masse.ts'
import { ValeurNormalisee } from './valeur-normalisee.ts'

/**
 * Conversation de l'assistant (L3-E01) : contrat de **stockage** par utilisateur, hors du référentiel des objets. Ce n'est
 * pas un type d'objet (pas d'ADR) : aucune conversation n'est indexée ni liée à un objet métier.
 */

/** ID d'une conversation : alloué par le code, motif sans `/` ni `.` (jamais un chemin). */
export const ConvId = z.string().regex(/^CNV-[0-9a-f]{12}$/).brand<'CNV'>()
export type ConvId = z.infer<typeof ConvId>

/** `Instant` vit dans `temps.ts` (UX-E04-F03) ; réexporté ici pour ne casser aucun import. */
export { Instant }

/** Fichier déposé dans le chat : rang `F1` à `F9` dans la conversation, jamais un nom de fichier. */
export const FichierId = z.string().regex(/^F[1-9]$/)
export type FichierId = z.infer<typeof FichierId>

/**
 * `xlsx` : classeur de collecte en masse (UX-E11), lu par le code, jamais par le modèle. `txt` : texte brut, source de remplissage (UX-E13-L3) ;
 * `csv` viendra avec les tableaux (L5).
 */
export const FORMATS_FICHIER_CHAT = ['pptx', 'docx', 'pdf', 'md', 'xlsx', 'txt'] as const
export const MAX_FICHIERS_CHAT = 3

export const FichierChat = z.strictObject({
  id: FichierId,
  /** Nom assaini, pour l'affichage seulement. */
  nom: z.string().max(120),
  format: z.enum(FORMATS_FICHIER_CHAT),
  taille: z.number().int().min(0),
  caracteres: z.number().int().min(0),
  /** Texte extrait par passage repéré : donnée non fiable, jamais une instruction. */
  passages: z.array(z.strictObject({ repere: z.string().max(120), texte: z.string() })),
  deposeLe: Instant,
})
export type FichierChat = z.infer<typeof FichierChat>

export const AppelOutil = z.strictObject({ id: z.string().max(80), nom: z.string().max(64), entree: z.unknown() })
export type AppelOutil = z.infer<typeof AppelOutil>

export const IdProposition = z.string().regex(/^PRO-\d{1,3}$/)

/** Identifiant d'une question de correspondance dans la conversation (UX-E13-L2). */
export const IdCorrespondance = z.string().regex(/^COR-\d{1,3}$/)

/** Où l'extrait a été retrouvé : posé **par le code** (le passage, la question), jamais repris du modèle. */
export const RepereSource = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('message') }),
  /** « diapositive 3 », « § Budget », « p. 2 ». */
  z.strictObject({ genre: z.literal('passage'), repere: z.string().max(120) }),
  z.strictObject({ genre: z.literal('question'), question: z.enum(QUESTIONS_QUALIFICATION), validee: z.boolean() }),
])
export type RepereSource = z.infer<typeof RepereSource>

/** Un extrait **retrouvé littéralement** dans la source (`extraitPresent`) : une donnée, affichée échappée, jamais une instruction. */
export const ExtraitAppui = z.strictObject({ extrait: z.string().trim().min(1).max(200), repere: RepereSource })
export type ExtraitAppui = z.infer<typeof ExtraitAppui>

/** Gestes que l'assistant propose à l'écran (UX-E13-L3) : un code neutre, le texte du bouton est celui du front. */
export const CODES_ACTION_CHAT = ['ouvrir_qualification'] as const
export const CodeActionChat = z.enum(CODES_ACTION_CHAT)
export type CodeActionChat = z.infer<typeof CodeActionChat>

export const BlocChat = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('question'), question: z.string().max(1000), choix: z.array(z.string().max(200)).max(8),
    /** UX-E13-L3 : l'extrait de la source qui motive la question (retrouvé littéralement par le code) ; nul pour une question sans source. */
    extrait: ExtraitAppui.nullable().default(null),
    /** UX-E13-L3 : les choix regroupés (ex. investissement → interne, externe) ; chaque libellé de groupe reprend des choix de `choix`. Vide : pas de groupe. */
    groupes: z.array(z.strictObject({ libelle: z.string().max(200), choix: z.array(z.string().max(200)).min(1).max(8) })).max(4).default([]),
  }),
  z.strictObject({ type: z.literal('proposition'), proposition: IdProposition }),
  /** Résultat d'une saisie confirmée (« C'est enregistré … ») : posé par le code, jamais par le modèle (UX-E13-L1). */
  z.strictObject({ type: z.literal('resultat'), proposition: IdProposition }),
  /** Question de correspondance posée par le code pour une valeur inconnue (UX-E13-L2, F04). */
  z.strictObject({ type: z.literal('correspondance'), correspondance: IdCorrespondance }),
  /** Un geste proposé par le code (UX-E13-L3) : `ouvrir_qualification` + l'initiative ; le texte du bouton est celui du front. */
  z.strictObject({ type: z.literal('action'), code: CodeActionChat, objet: z.string().max(60) }),
])
export type BlocChat = z.infer<typeof BlocChat>

export const ResultatOutilChat = z.strictObject({ appel: z.string().max(80), nom: z.string().max(64), contenu: z.string().max(12_100), erreur: z.boolean() })

// --- Contexte de page (UX-E13-L1, F01) ------------------------------------------------------------------------

/** Contexte de page **revalidé par le serveur** (F01), rangé avec le message de l'utilisateur. Jamais un texte libre de la page. */
export const ContextePage = z.discriminatedUnion('page', [
  z.strictObject({ page: z.literal('fiche'), objet: CibleSaisie, type: z.union([TypeObjet, z.literal('lot')]), titre: z.string().max(500), statut: z.string().max(40), onglet: z.string().regex(/^[a-z_]{1,30}$/).nullable() }),
  z.strictObject({ page: z.literal('liste'), type: TypeObjet, statut: z.string().max(40).nullable(), filtres: z.record(z.string().max(40), z.string().max(80)), nombre: z.number().int().min(0), ignores: z.array(z.string().max(40)).max(10) }),
  z.strictObject({ page: z.literal('campagne'), campagne: CampagneId }),
  z.strictObject({ page: z.literal('autre') }),
  /** Contexte envoyé mais refusé (identifiant inconnu, masqué, mal formé) : rien n'en est gardé. */
  z.strictObject({ page: z.literal('ignore') }),
])
export type ContextePage = z.infer<typeof ContextePage>

export const MessageChat = z.discriminatedUnion('role', [
  z.strictObject({ role: z.literal('utilisateur'), date: Instant, texte: z.string().max(4000), fichiers: z.array(FichierId).default([]), contexte: ContextePage.nullable().default(null) }),
  z.strictObject({ role: z.literal('assistant'), date: Instant, texte: z.string().max(20_000), appels: z.array(AppelOutil).default([]), blocs: z.array(BlocChat).default([]), coupee: z.boolean().default(false) }),
  z.strictObject({ role: z.literal('outils'), date: Instant, resultats: z.array(ResultatOutilChat).max(20) }),
])
export type MessageChat = z.infer<typeof MessageChat>

// --- Propositions de modification (UX-E13-L1, F02) -------------------------------------------------------------

/** Valeur montrée sur la carte : typée, le front la met en forme (Intl, i18n). Jamais un libellé écrit par le serveur. */
export const ValeurAffichee = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('vide') }),
  z.strictObject({ genre: z.literal('texte'), texte: z.string().max(500) }),
  z.strictObject({ genre: z.literal('texte_long'), extrait: z.string().max(300), longueur: z.number().int().min(0) }),
  z.strictObject({ genre: z.literal('code'), code: z.string().max(60) }), // libellé : (type, champ, code) côté front
  z.strictObject({ genre: z.literal('codes'), codes: z.array(z.string().max(60)).max(30) }),
  z.strictObject({ genre: z.literal('nombre'), nombre: z.number() }),
  z.strictObject({ genre: z.literal('montant'), euros: z.number().int() }),
  z.strictObject({ genre: z.literal('trimestre'), trimestre: Trimestre }),
  z.strictObject({ genre: z.literal('date'), date: DateIso }),
  z.strictObject({ genre: z.literal('liste'), elements: z.array(z.string().max(200)).max(50) }),
  z.strictObject({
    genre: z.literal('sous_enveloppes'),
    lignes: z.array(z.strictObject({ montant: z.number().int(), nature: NatureMontant, source: SourceMontant, libelle: z.string().max(120).nullable() })).max(20),
    total: z.number().int(),
  }),
  z.strictObject({ genre: z.literal('run'), annuel: z.number().int(), nature: NatureRun, debut: DebutRun }),
  z.strictObject({ genre: z.literal('reference'), id: z.string().max(40), titre: z.string().max(500).nullable() }),
])
export type ValeurAffichee = z.infer<typeof ValeurAffichee>

/** Alerte (RG-MOD-08) ou information de la carte : code neutre et paramètres ; le texte est dans `locales/fr`. */
export const SignalSaisie = z.strictObject({ code: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/), parametres: z.record(z.string().max(30), z.union([z.string().max(200), z.number()])) })
export type SignalSaisie = z.infer<typeof SignalSaisie>

// --- Valeur dite et source d'une saisie (UX-E13-L3, F06, F07) ---------------------------------------------------

const SousEnveloppeSaisie = z.strictObject({
  montant: z.union([z.string().max(60), z.number()]),
  nature: z.string().max(40).optional(),
  source: z.string().max(40).optional(),
  libelle: z.string().max(120).nullable().optional(),
})
const RunSaisie = z.strictObject({ annuel: z.union([z.string().max(60), z.number()]), nature: z.string().max(40).optional(), debut: z.string().max(40).optional() })

/**
 * Valeur dite par l'utilisateur ou lue dans une source : texte, nombre, booléen, nul, liste de textes, sous-enveloppes ou run (codes et montants en
 * texte ou nombre ; le code normalise). Descendue de l'application : la lecture d'une source la range dans la conversation.
 */
export const ValeurSaisie = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(SousEnveloppeSaisie).max(20),
  RunSaisie,
])
export type ValeurSaisie = z.infer<typeof ValeurSaisie>

/** Identifiant d'une lecture de source dans la conversation (`SRC-1`). */
export const IdLecture = z.string().regex(/^SRC-\d{1,2}$/)
export type IdLecture = z.infer<typeof IdLecture>

/** Ce qui fonde une ligne remplie depuis une source. */
export const AppuiSaisie = z.strictObject({
  extraits: z.array(ExtraitAppui).min(1).max(3),
  /** F07 : pourquoi cette note, écrit par le modèle (donnée, 200 caractères) ; nul pour F06. */
  motif: z.string().trim().min(1).max(200).nullable(),
  /** La ligne remplace une valeur déjà renseignée (RG-SRC-06, RG-Q2V-04) : posé par le code. */
  remplace: z.boolean(),
})
export type AppuiSaisie = z.infer<typeof AppuiSaisie>

export const RAISONS_ECART_SOURCE = [
  'extrait_introuvable', // aucun extrait cité ne se retrouve dans la source
  'champ_hors_cible', // champ hors catalogue, hors source (priorité, statut…), invisible ou réservé à un autre rôle
  'valeur_illisible', // refus de normalisation (montant, trimestre, note hors échelle, texte absent de la source)
  'appui_insuffisant', // F07 : seules des réponses de moins de 15 caractères la fondent
  'a_preciser', // ambiguïté connue (capex ou opex, interne ou externe…) : question posée
  'contradiction', // la source dit deux choses
  'deja_a_cette_valeur', // la valeur lue est celle de la fiche
] as const
export const RaisonEcartSource = z.enum(RAISONS_ECART_SOURCE)
export type RaisonEcartSource = z.infer<typeof RaisonEcartSource>

const EcartSource = z.strictObject({ champ: z.string().max(60), raison: RaisonEcartSource })
const ContradictionSource = z.strictObject({ champ: z.string().max(60), extraits: z.array(ExtraitAppui).min(2).max(3) })

/** Descripteur de la source d'une modification : posé par le code. Le texte de la source n'y est pas. */
export const SourceSaisie = z.strictObject({
  lecture: IdLecture,
  genre: GenreSource,
  fichier: FichierId.nullable(),
  /** Nom assaini du fichier ; nul pour le texte collé et la Qualification. */
  nom: z.string().max(120).nullable(),
  /** Champs cherchés et non trouvés (demandés, ou vides sur la fiche), 12 au plus : le front compose « Non trouvé dans la source : … ». */
  nonTrouves: z.array(z.string().max(60)).max(12),
  ecartees: z.array(EcartSource).max(24),
  contradictions: z.array(ContradictionSource).max(6),
  /** Ce qui a été lu, en nombres (passages, diapositives, réponses) : jamais un texte de la source. Une carte d'avant se relit à 0. */
  lus: z.number().int().min(0).max(100_000).default(0),
  /** Dont réponses de la Qualification non validées (0 hors Qualification). */
  nonValidees: z.number().int().min(0).max(100_000).default(0),
})
export type SourceSaisie = z.infer<typeof SourceSaisie>

/**
 * Une ligne « avant → après » ; `derive` : ligne calculée par le code (ex. coût total demandé), pas demandée. `note` : ce que le code a fait de la
 * valeur dite, dit sur la ligne (`lu_comme` {brut, code}, `lu_comme_choix` {brut, code} « à votre choix », `nouveau_portefeuille` {code, libelle}) ;
 * nulle sinon. Une proposition d'avant la note se relit avec `null`. `appui` : les extraits de la source qui fondent la valeur (UX-E13-L3, F06, F07) ;
 * nul pour une saisie par consigne.
 */
export const LigneSaisie = z.strictObject({
  champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee, derive: z.boolean(), note: SignalSaisie.nullable().default(null),
  appui: AppuiSaisie.nullable().default(null),
})
export type LigneSaisie = z.infer<typeof LigneSaisie>

export const BilanEtape = z.strictObject({
  commande: z.union([CommandeSaisie, CommandePrealable]),
  statut: z.enum(['appliquee', 'inchangee', 'echec', 'non_tentee']),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})
export type BilanEtape = z.infer<typeof BilanEtape>

/** Un changement **normalisé par le code** (codes, euros, trimestres) : ce que la confirmation rejoue. */
export const ChangementNormalise = z.strictObject({ champ: z.string().max(60), valeur: ValeurNormalisee })
export type ChangementNormalise = z.infer<typeof ChangementNormalise>

export const ModificationProposee = z.strictObject({
  cible: CibleSaisie,
  type: TypeSaisie,
  titre: z.string().max(500),
  /** Empreinte de l'objet (de l'initiative, pour un lot) lue à la proposition (RG-MOD-12). */
  empreinte: z.string().min(1).max(64),
  changements: z.array(ChangementNormalise).min(1).max(12),
  lignes: z.array(LigneSaisie).max(40),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Rempli à la confirmation, une entrée par commande, dans `ORDRE_COMMANDES`. */
  bilan: z.array(BilanEtape).max(12).default([]),
  /** Source de la modification (UX-E13-L3) ; nulle pour une saisie par consigne. Sa `lecture` existe dans `Conversation.lectures` (vérifié par l'outil). */
  source: SourceSaisie.nullable().default(null),
})
export type ModificationProposee = z.infer<typeof ModificationProposee>

// --- Propositions de création (F03) ---------------------------------------------------------------------------

const ValeurChamp = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.union([z.string().max(2000), z.strictObject({ regle: RegId, action: z.enum(['cree', 'modifie', 'deroge']) })])).max(50),
])

export const ObjetPropose = z.strictObject({
  /** Clé interne `o1`, `o2`… : un champ ou un lien peut la citer (`#o2`) ; elle est résolue vers l'ID alloué à la création. */
  cle: z.string().regex(/^o\d{1,2}$/),
  type: TypeObjet,
  champs: z.record(z.string().max(64), ValeurChamp),
  liens: z.array(z.strictObject({
    type: z.enum(TYPES_LIEN),
    cible: z.string().max(40),
    attributs: z.record(z.string().max(32), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).default({}),
  })).max(20),
  /** Fichiers du chat à joindre à l'objet créé, à la confirmation seulement. */
  fichiers: z.array(FichierId).max(MAX_FICHIERS_CHAT),
})
export type ObjetPropose = z.infer<typeof ObjetPropose>

export const SyntheseObjet = z.strictObject({
  cle: z.string(),
  /** `portefeuille` et `lot` : lignes d'un classeur de collecte (UX-E11), qui ne sont pas des objets du référentiel. */
  type: z.union([TypeObjet, z.enum(['portefeuille', 'lot'])]),
  titre: z.string(),
  champs: z.array(z.strictObject({
    nom: z.string(), valeur: z.string(), genre: z.enum(['texte', 'texte_long', 'choix', 'nombre', 'liste']),
    choix: z.array(z.string()).optional(), obligatoire: z.boolean(),
  })),
  liens: z.array(z.strictObject({ type: z.string(), cible: z.string(), titre: z.string().nullable() })),
  /** Ce que le code pose lui-même : statut initial, étiquette, créateur, ID alloué à la création. */
  defauts: z.array(z.strictObject({ nom: z.string(), valeur: z.string() })),
  avertissements: z.array(z.strictObject({ code: z.string(), detail: z.string().optional() })),
})
export type SyntheseObjet = z.infer<typeof SyntheseObjet>

export const STATUTS_PROPOSITION_CHAT = ['en_attente', 'en_cours', 'executee', 'echec', 'annulee', 'remplacee', 'expiree'] as const

export const ISSUES_LIGNE_COLLECTE = ['cree', 'mis_a_jour', 'inchange', 'erreur'] as const

/**
 * Collecte en masse (UX-E11, décisions du porteur du 7 décembre 2026) : la proposition désigne le classeur déposé (relu à la confirmation)
 * et compte ses lignes par issue ; la synthèse en donne le détail ligne par ligne (les lignes inchangées sont seulement comptées).
 */
export const CollecteProposee = z.strictObject({
  fichier: FichierId,
  comptes: z.strictObject(Object.fromEntries(ISSUES_LIGNE_COLLECTE.map((i) => [i, z.number().int().min(0)])) as Record<(typeof ISSUES_LIGNE_COLLECTE)[number], z.ZodNumber>),
})
export type CollecteProposee = z.infer<typeof CollecteProposee>

// --- Correspondance d'une valeur inconnue (UX-E13-L2, F04) -------------------------------------------------------

/** Ce que l'utilisateur choisit : une valeur existante (code), la création de la valeur saisie, ou aucune des deux (le champ ne change pas). */
export const ChoixCorrespondance = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('existante'), code: z.string().max(60) }),
  z.strictObject({ genre: z.literal('creer') }),
  z.strictObject({ genre: z.literal('aucune') }),
])
export type ChoixCorrespondance = z.infer<typeof ChoixCorrespondance>

/**
 * Une valeur dite par l'utilisateur (ou lue dans une source) qui n'a **aucune** correspondance : question posée **par le code**, choix retenu par
 * le code. Rangée dans la conversation ; s'applique à toute proposition suivante de la conversation sur le même type, le même champ et la même
 * valeur (comparée sans casse, accents ni ponctuation). Jamais dans le référentiel.
 */
export const CorrespondanceValeur = z.strictObject({
  id: IdCorrespondance,
  type: z.union([TypeObjet, z.literal('lot')]),
  champ: z.string().max(60),
  /** La valeur telle qu'elle a été dite : une donnée, affichée échappée, jamais une instruction. */
  brut: z.string().min(1).max(200),
  famille: FamilleListe,
  parametre: z.enum(['portefeuilles', 'origines']).nullable(),
  /**
   * Objet visé par la saisie : un objet **visible** (`id` et `titre` lus), ou, pour une création, l'objet proposé (`id` nul, `titre` de la proposition).
   * Un `id` nul dit à l'écran que la question vient d'une création.
   */
  objet: z.strictObject({ type: z.union([TypeObjet, z.literal('lot')]), id: z.string().max(40).nullable(), titre: z.string().max(500).nullable() }),
  /**
   * La valeur la plus proche, calculée par le code, toujours parmi `existantes` (en tête). Liste fixe : proximité du code (RG-COR-03, 04) ;
   * liste paramétrable : rapprochement lexical avec seuil (D1), nulle si rien n'est proche : jamais choisie par le modèle (RG-ASS-11).
   */
  proche: z.string().max(60).nullable(),
  /**
   * Codes existants proposés au choix, 100 au plus. Liste paramétrable : ordre alphabétique des libellés ; liste fixe : ordre de l'énumération ;
   * la valeur proche en tête. `nombre` : initiatives **visibles** de l'utilisateur qui portent la valeur (portefeuille, origine) ; nul pour une
   * liste fixe et pour un type autre qu'initiative.
   */
  existantes: z.array(z.strictObject({ code: z.string().max(60), nombre: z.number().int().min(0).nullable() })).max(100),
  /** Paramétrable seulement : la création est-elle offerte, avec quel code et quel libellé, sinon pourquoi. Liste fixe : nulle. */
  creation: z.strictObject({
    possible: z.boolean(),
    raison: z.enum(['non_autorise', 'sans_commande', 'parametrage_non_modifiable', 'libelle_invalide']).nullable(),
    code: CodeParametre.nullable(),
    libelle: z.string().max(120).nullable(),
  }).nullable(),
  /** Lignes concernées : 1 en L2 (une consigne, un objet) ; F08, F09 regroupent par valeur. */
  occurrences: z.number().int().min(1).max(2000),
  statut: z.enum(['en_attente', 'retenue', 'refusee', 'remplacee']),
  choix: ChoixCorrespondance.nullable(),
  creeLe: Instant,
})
export type CorrespondanceValeur = z.infer<typeof CorrespondanceValeur>

// --- Préalables d'une saisie (UX-E13-L2) ---------------------------------------------------------------------------

/** Écriture faite **avant** les commandes de la saisie (RG-COR-05) : la création d'un portefeuille retenue par une correspondance. */
export const PrealableSaisie = z.strictObject({
  genre: z.literal('creer_portefeuille'),
  code: CodeParametre,
  libelle: z.string().trim().min(1).max(120),
  correspondance: IdCorrespondance,
})
export type PrealableSaisie = z.infer<typeof PrealableSaisie>

// --- Création alignée sur la modification (UX-E13-L2, F05) ---------------------------------------------------------

export const LienAffiche = z.strictObject({ type: z.string().max(40), cible: z.string().max(40), titre: z.string().max(500).nullable() })
export type LienAffiche = z.infer<typeof LienAffiche>

/** Un objet de la carte de création : ce que le code montre, typé comme la carte de modification (avant toujours `vide`). */
export const ObjetCree = z.strictObject({
  cle: z.string().regex(/^o\d{1,2}$/),
  type: TypeObjet,
  titre: z.string().max(500),
  /** Champs demandés ; puis les valeurs posées par le code (`derive: true` : statut, créateur, étiquette). */
  lignes: z.array(LigneSaisie).max(40),
  liens: z.array(LienAffiche).max(30),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
})
export type ObjetCree = z.infer<typeof ObjetCree>

export const CreationProposee = z.strictObject({
  objets: z.array(ObjetCree).min(1).max(10),
  /** Compléments normalisés par objet (`COMPLEMENTS_CREATION`) : rejoués après la création, jamais rendus au client. */
  complements: z.array(z.strictObject({ cle: z.string().regex(/^o\d{1,2}$/), changements: z.array(ChangementNormalise).min(1).max(12) })).max(10),
  /** Rempli à la confirmation : préalables, puis compléments, dans l'ordre d'exécution. */
  bilan: z.array(BilanEtape).max(30).default([]),
})
export type CreationProposee = z.infer<typeof CreationProposee>


// --- Mise à jour en masse par segment (UX-E13-L4, F08) ---------------------------------------------------------------

/** Raison d'une ligne refusée à l'aperçu : celles de `obstacleSaisie` (L1), plus deux propres au calcul, plus deux réservées à une source (L5, D7). */
export const RAISONS_LIGNE_MASSE = [
  'non_autorise', 'pas_sur_cet_objet', 'statut_final', 'etat_incompatible', 'exercice_clos', 'champ_non_modifiable', 'transition_interdite',
  /** Ex. décalage d'un démarrage invalide, pourcentage qui rend un montant négatif. */
  'regle_inapplicable',
  /** D7 (L5) : jamais produites par une masse de segment ; une ligne de source dont la valeur est refusée par `normaliserValeur`, ou illisible au redépôt. */
  'valeur_refusee', 'valeur_illisible',
] as const
export const RaisonLigneMasse = z.enum(RAISONS_LIGNE_MASSE)
export type RaisonLigneMasse = z.infer<typeof RaisonLigneMasse>

/** `sans_valeur` n'est pas un refus : la ligne est `inchangee` (rien à calculer), avec ce motif. */
export const MotifInchange = z.enum(['deja_a_cette_valeur', 'sans_valeur'])
export type MotifInchange = z.infer<typeof MotifInchange>

/**
 * Ce que devient une ligne à la confirmation. `conflit` : modifié par un tiers depuis l'aperçu (empreinte) et pas déjà à la valeur cible ;
 * `non_tentee` : application interrompue avant elle ; `echec` : sa commande l'a refusée (le bilan de la ligne dit laquelle).
 */
export const BilanLigneMasse = z.strictObject({
  statut: z.enum(['appliquee', 'inchangee', 'conflit', 'echec', 'non_tentee']),
  etapes: z.array(BilanEtape).max(12),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})
export type BilanLigneMasse = z.infer<typeof BilanLigneMasse>

/** D2 (L5) : 12 champs au plus par ligne (une source peut porter jusqu'à 12 colonnes). La consigne d'un segment reste à 3 champs (`CHAMPS_CONSIGNE_SEGMENT`). */
export const CHAMPS_LIGNE_MASSE = 12
export const CHAMPS_CONSIGNE_SEGMENT = 3
/** Lignes d'une masse (RG-SEG-08, EPIC Q7) et lignes rendues par page. */
export const LIGNES_MASSE_MAX = 2000
export const LIGNES_PAGE_MASSE = 100

export const LigneMasse = z.strictObject({
  cible: ObjetId,
  /** D6 (L5) : rang de la ligne dans la source (pour la dire et pour le fichier d'arbitrage). Toujours nul pour un segment. */
  rang: z.number().int().min(1).max(5100).nullable().default(null),
  titre: z.string().max(200),
  /** Empreinte lue à l'aperçu (RG-SEG-11). Jamais rendue au client. */
  empreinte: z.string().min(1).max(64),
  issue: z.enum(['modifiee', 'inchangee', 'refusee']),
  raison: RaisonLigneMasse.nullable(),
  motif: MotifInchange.nullable(),
  /** Champ en cause d'un refus. */
  champ: z.string().max(60).nullable(),
  /**
   * Une entrée par champ changé : avant → après, typés comme la carte de L1 ; 3 au plus pour un segment (règle croisée de `MasseProposee`).
   * Pour une règle `pourcentage` sur des sous-enveloppes, `avant` et `apres` sont des `montant` : la somme des lignes de la nature visée (ou de toutes), calculée
   * par le serveur ; le front n'additionne rien (colonne « Capex » de la maquette, scénarios 20 et 22).
   */
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee })).max(CHAMPS_LIGNE_MASSE),
  /** Valeurs cibles normalisées, calculées à l'aperçu : **ce que la confirmation écrit** (réentrant). Jamais rendues au client. */
  cibles: z.array(ChangementNormalise).max(CHAMPS_LIGNE_MASSE),
  /** Rempli à la confirmation (ou à l'interruption) ; nul à l'aperçu. */
  bilan: BilanLigneMasse.nullable().default(null),
})
export type LigneMasse = z.infer<typeof LigneMasse>

/** Le segment tel que le serveur l'a résolu (RG-SEG-01) : d'où il vient et ce qui le définit. Les IDs figés sont ceux des lignes. */
export const SegmentMasse = z.strictObject({
  origine: z.enum(['page', 'filtre', 'liste']),
  type: TypeMasse,
  statut: z.string().max(40).nullable(),
  filtres: z.record(z.string().max(40), z.string().max(80)),
})
export type SegmentMasse = z.infer<typeof SegmentMasse>

/** D1 (L5) : d'où vient la masse. L4 pose l'union avec le seul genre `segment` ; le contrat de L5 ajoute `{ genre: 'source', source: SourceMasse }`. */
export const OrigineMasse = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('segment'), segment: SegmentMasse, consigne: z.array(ConsigneChamp).min(1).max(CHAMPS_CONSIGNE_SEGMENT) }),
])
export type OrigineMasse = z.infer<typeof OrigineMasse>

/** Comptes de l'aperçu. D4 (L5) : `lignes` peut valoir 0 pour une source (tout est à problème ou non modifiable) ; pour un segment, 1 au moins (règle croisée). */
export const ComptesMasse = z.strictObject({
  lignes: z.number().int().min(0).max(LIGNES_MASSE_MAX), modifiees: z.number().int().min(0), inchangees: z.number().int().min(0), refusees: z.number().int().min(0),
})
export type ComptesMasse = z.infer<typeof ComptesMasse>

/** Bilan final : un compte par statut de ligne (les refusées sont celles de l'aperçu, jamais tentées). */
export const BilanMasse = z.strictObject({
  appliquees: z.number().int().min(0), inchangees: z.number().int().min(0), conflits: z.number().int().min(0),
  echecs: z.number().int().min(0), nonTentees: z.number().int().min(0), refusees: z.number().int().min(0),
  /** Servi par le code : conflits + échecs + non tentées (les refusées de l'aperçu n'en font pas partie) ; le client ne somme jamais lui-même. */
  nonAppliquees: z.number().int().min(0).default(0),
})
export type BilanMasse = z.infer<typeof BilanMasse>

export const MasseProposee = z.strictObject({
  origine: OrigineMasse,
  lignes: z.array(LigneMasse).max(LIGNES_MASSE_MAX),
  comptes: ComptesMasse,
  /** Alertes et infos **agrégées**, calculées sur l'état après application complète (RG-SEG-06). */
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Lignes traitées pendant l'application (paquets de 100) : une relecture montre la progression. */
  traitees: z.number().int().min(0).max(LIGNES_MASSE_MAX).default(0),
  /** Rempli à la fin (ou à l'interruption). */
  bilan: BilanMasse.nullable().default(null),
  /** Dernier progrès de l'application (début, puis chaque paquet) : une masse `en_cours` sans progrès depuis `MASSE_SANS_PROGRES_MIN` minutes est orpheline et se reprend. */
  progresLe: Instant.nullable().default(null),
  /** L'utilisateur a demandé l'arrêt (`arreterMasse`) : l'application s'arrête à la fin du paquet en cours. */
  arretDemande: z.boolean().default(false),
}).superRefine((m, ctx) => {
  const mal = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message })
  const compte = (issue: LigneMasse['issue']): number => m.lignes.filter((l) => l.issue === issue).length
  // Pour toute origine : les comptes sont ceux des lignes.
  if (m.comptes.lignes !== m.lignes.length) mal(['comptes', 'lignes'], 'comptes_incoherents')
  if (m.comptes.modifiees !== compte('modifiee') || m.comptes.inchangees !== compte('inchangee') || m.comptes.refusees !== compte('refusee')) mal(['comptes'], 'comptes_incoherents')
  // Invariants d'un segment : au moins une ligne, 3 champs au plus par ligne, aucun rang, jamais une raison propre à une source.
  if (m.origine.genre === 'segment') {
    if (m.lignes.length === 0) mal(['lignes'], 'segment_vide')
    m.lignes.forEach((l, i) => {
      if (l.valeurs.length > CHAMPS_CONSIGNE_SEGMENT || l.cibles.length > CHAMPS_CONSIGNE_SEGMENT) mal(['lignes', i, 'valeurs'], 'trop_de_champs')
      if (l.rang !== null) mal(['lignes', i, 'rang'], 'rang_hors_source')
      if (l.raison === 'valeur_refusee' || l.raison === 'valeur_illisible') mal(['lignes', i, 'raison'], 'raison_hors_segment')
    })
  }
})
export type MasseProposee = z.infer<typeof MasseProposee>

/** Forme de la proposition sans la règle croisée objets / collecte : base des schémas dérivés (`omit`, `extend`) de l'API. */
export const PropositionBase = z.strictObject({
  id: IdProposition,
  /** Jeton à usage unique et expirant, jamais transmis au modèle. */
  jeton: z.string().regex(/^[0-9a-f]{48}$/),
  creeLe: Instant,
  expireLe: Instant,
  statut: z.enum(STATUTS_PROPOSITION_CHAT),
  /** Le tour qui l'a produite avait lu des données (fichier, fiche, résultat d'outil) : à relire avec attention. */
  fondeeSurDonnees: z.boolean(),
  /** Vide pour une collecte (le classeur fait foi) ; de 1 à 10 objets sinon (règle croisée de `Proposition`). */
  objets: z.array(ObjetPropose).max(10),
  synthese: z.array(SyntheseObjet).max(2000),
  resultat: z.array(z.strictObject({ cle: z.string(), id: z.string() })).default([]),
  erreur: z.strictObject({ code: z.string(), chemin: z.string().optional(), detail: z.string().optional(), cle: z.string().optional() }).nullable().default(null),
  collecte: CollecteProposee.nullable().default(null),
  /** Modification d'un objet existant par consigne (UX-E13-L1) ; nulle pour une création et une collecte. */
  modification: ModificationProposee.nullable().default(null),
  /** Carte de création alignée sur la modification (UX-E13-L2) ; nulle pour une collecte, une modification et une création d'avant L2. */
  creation: CreationProposee.nullable().default(null),
  /** Écritures faites avant les commandes de la saisie (valeur paramétrée créée par une correspondance). */
  prealables: z.array(PrealableSaisie).max(5).default([]),
  /** Mise à jour en masse par segment (UX-E13-L4) ; nulle pour une création, une collecte, une modification : une proposition d'avant se relit. */
  masse: MasseProposee.nullable().default(null),
})
/**
 * Une proposition porte **exactement un des quatre** : 1 à 10 objets (création), une collecte (le classeur fait foi, aucun objet), une
 * modification (aucun objet) ou une masse (aucun objet). Une `creation` suppose des objets, de mêmes clés ; des `prealables` suppose une création,
 * une modification ou une masse (une valeur créée pour tout un segment). Sinon `proposition_incoherente`.
 */
export const Proposition = PropositionBase.superRefine((p, ctx) => {
  const incoherent = (): void => ctx.addIssue({ code: 'custom', path: ['objets'], message: 'proposition_incoherente' })
  const genres = (p.objets.length > 0 ? 1 : 0) + (p.collecte === null ? 0 : 1) + (p.modification === null ? 0 : 1) + (p.masse === null ? 0 : 1)
  if (genres !== 1) incoherent()
  if (p.creation !== null) {
    const cles = (l: readonly { cle: string }[]): string => l.map((x) => x.cle).join(',')
    if (p.objets.length === 0 || cles(p.creation.objets) !== cles(p.objets)) incoherent()
  }
  if (p.prealables.length > 0 && p.collecte !== null) incoherent()
})
export type Proposition = z.infer<typeof Proposition>

// --- Lecture d'une source (UX-E13-L3) ------------------------------------------------------------------------------

/**
 * Lecture d'une source par le modèle d'analyse, **vérifiée par le code**, rangée dans la conversation pour être réutilisée sans nouvel appel
 * (rappel après une correspondance ou une précision). Ni le texte de la source, ni la réponse brute du modèle : seulement les valeurs retenues
 * et leurs extraits vérifiés. Jamais dans le référentiel, jamais rendue au front.
 */
export const LectureSource = z.strictObject({
  id: IdLecture,
  usage: z.enum(['remplir_source', 'valeur_qualification']),
  objet: CibleSaisie,
  type: TypeSaisie,
  genre: GenreSource,
  fichier: FichierId.nullable(),
  /** Rang absolu du message de l'utilisateur lu (texte collé) ; nul sinon. */
  message: z.number().int().min(0).max(499).nullable(),
  nom: z.string().max(120).nullable(),
  /** Empreinte du texte lu (`empreinteTexte`) : une source changée (Qualification modifiée) n'est pas réutilisée. */
  empreinte: z.string().min(1).max(64),
  champs: z.array(z.string().max(60)).max(40),
  demandes: z.array(z.string().max(60)).max(12),
  retenues: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurSaisie, motif: z.string().max(200).nullable(), extraits: z.array(ExtraitAppui).min(1).max(3) })).max(24),
  ecartees: z.array(EcartSource).max(24),
  contradictions: z.array(ContradictionSource).max(6),
  modele: z.string().max(120),
  versionPrompt: z.string().max(20),
  creeLe: Instant,
})
export type LectureSource = z.infer<typeof LectureSource>

export const Conversation = z.strictObject({
  id: ConvId,
  proprietaire: z.string().min(1).max(200),
  titre: z.string().max(120),
  creeLe: Instant,
  modifieLe: Instant,
  /** Début du tour en cours : verrou de reprise, considéré périmé au-delà de 10 minutes. */
  enCours: Instant.nullable(),
  messages: z.array(MessageChat).max(500),
  fichiers: z.array(FichierChat).max(MAX_FICHIERS_CHAT),
  propositions: z.array(Proposition).max(100).default([]),
  /** Valeurs inconnues et choix de l'utilisateur (UX-E13-L2) : jamais dans le référentiel. */
  correspondances: z.array(CorrespondanceValeur).max(50).default([]),
  /** Lectures de sources (UX-E13-L3), réutilisées sans nouvel appel au modèle ; jamais rendues au client, jamais dans le référentiel. */
  lectures: z.array(LectureSource).max(20).default([]),
})
export type Conversation = z.infer<typeof Conversation>

export const ResumeConversation = z.strictObject({ id: ConvId, titre: z.string(), modifieLe: Instant, messages: z.number().int() })
export type ResumeConversation = z.infer<typeof ResumeConversation>
