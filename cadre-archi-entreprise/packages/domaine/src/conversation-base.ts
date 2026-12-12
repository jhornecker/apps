import { z } from 'zod'
import { CampagneId, TypeObjet } from './id.ts'
import { Instant } from './temps.ts'
import { CibleSaisie } from './catalogue-saisie.ts'
import { QUESTIONS_QUALIFICATION } from './objets/initiative.ts'

/** ID d'une conversation : alloué par le code, motif sans `/` ni `.` (jamais un chemin). */
export const ConvId = z.string().regex(/^CNV-[0-9a-f]{12}$/).brand<'CNV'>()
export type ConvId = z.infer<typeof ConvId>


/** Fichier déposé dans le chat : rang `F1` à `F9` dans la conversation, jamais un nom de fichier. */
export const FichierId = z.string().regex(/^F[1-9]$/)
export type FichierId = z.infer<typeof FichierId>

/**
 * `xlsx` : classeur de collecte en masse (UX-E11) ou source libre (UX-E13-L5), lu par le code, jamais par le modèle. `txt` : texte brut, source de
 * remplissage (UX-E13-L3). `csv` (UX-E13-L5) : tableau lu comme du texte par le code (UTF-8, sinon Windows-1252), source libre seulement.
 */
export const FORMATS_FICHIER_CHAT = ['pptx', 'docx', 'pdf', 'md', 'xlsx', 'txt', 'csv'] as const
/** Fichiers **actifs** (non retirés) d'une conversation. */
export const MAX_FICHIERS_CHAT = 3
/** Rangs `F1` à `F9` : un rang n'est jamais réutilisé, même après `retirerFichierChat` (§ 22) ; la conversation garde donc jusqu'à 9 fichiers, dont 3 actifs au plus. */
export const MAX_RANGS_FICHIER_CHAT = 9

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
  /**
   * § 22 : fichier **retiré** par la personne qui l'avait déposé (`retirerFichierChat`). Le rang reste (jamais réutilisé), les octets sont effacés, `passages` est
   * vide (règle croisée de `Conversation`) : son contenu n'est plus jamais envoyé au modèle ni lisible par `lire_tableau`. Nul : fichier actif.
   */
  retireLe: Instant.nullable().default(null),
})
export type FichierChat = z.infer<typeof FichierChat>

export const AppelOutil = z.strictObject({ id: z.string().max(80), nom: z.string().max(64), entree: z.unknown() })
export type AppelOutil = z.infer<typeof AppelOutil>

export const IdProposition = z.string().regex(/^PRO-\d{1,3}$/)

/** Identifiant d'une question de correspondance dans la conversation (UX-E13-L2). */
export const IdCorrespondance = z.string().regex(/^COR-\d{1,3}$/)

/** Identifiant d'un tableau lu (UX-E13-L5) et d'une question directe posée par le code sur ce tableau (`QST-n`, unique dans la conversation). */
export const IdTableau = z.string().regex(/^TAB-\d{1,2}$/)
export type IdTableau = z.infer<typeof IdTableau>
export const IdQuestion = z.string().regex(/^QST-\d{1,3}$/)
export type IdQuestion = z.infer<typeof IdQuestion>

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
  /**
   * Question directe posée par le code sur un tableau (UX-E13-L5, D-L5-9) : colonne douteuse, nom ambigu, cellule illisible… Le bloc ne porte **que** le renvoi ;
   * la question, ses choix codés et sa réponse sont dans `ConversationVue.questions`. Le texte vient du front (`chat.question.*`), jamais du modèle.
   */
  z.strictObject({ type: z.literal('question_tableau'), lecture: IdTableau, question: IdQuestion }),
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
  z.strictObject({
    role: z.literal('utilisateur'), date: Instant, texte: z.string().max(4000), fichiers: z.array(FichierId).default([]), contexte: ContextePage.nullable().default(null),
    /** UX-E13-L5 (A9) : le message porte un tableau collé, lu par le code et **masqué** dans la copie que reçoit le modèle ; nul sinon. */
    tableau: IdTableau.nullable().default(null),
  }),
  z.strictObject({ role: z.literal('assistant'), date: Instant, texte: z.string().max(20_000), appels: z.array(AppelOutil).default([]), blocs: z.array(BlocChat).default([]), coupee: z.boolean().default(false) }),
  z.strictObject({ role: z.literal('outils'), date: Instant, resultats: z.array(ResultatOutilChat).max(20) }),
])
export type MessageChat = z.infer<typeof MessageChat>
