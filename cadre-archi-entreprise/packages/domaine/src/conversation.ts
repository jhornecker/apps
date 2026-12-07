import { z } from 'zod'
import { RegId, TypeObjet } from './id.ts'
import { TYPES_LIEN } from './liens.ts'
import { Instant } from './temps.ts'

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

/** `xlsx` : classeur de collecte en masse (UX-E11), lu par le code, jamais par le modèle. */
export const FORMATS_FICHIER_CHAT = ['pptx', 'docx', 'pdf', 'md', 'xlsx'] as const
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

export const BlocChat = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('question'), question: z.string().max(1000), choix: z.array(z.string().max(200)).max(8) }),
  z.strictObject({ type: z.literal('proposition'), proposition: IdProposition }),
])
export type BlocChat = z.infer<typeof BlocChat>

export const ResultatOutilChat = z.strictObject({ appel: z.string().max(80), nom: z.string().max(64), contenu: z.string().max(12_100), erreur: z.boolean() })

export const MessageChat = z.discriminatedUnion('role', [
  z.strictObject({ role: z.literal('utilisateur'), date: Instant, texte: z.string().max(4000), fichiers: z.array(FichierId).default([]) }),
  z.strictObject({ role: z.literal('assistant'), date: Instant, texte: z.string().max(20_000), appels: z.array(AppelOutil).default([]), blocs: z.array(BlocChat).default([]), coupee: z.boolean().default(false) }),
  z.strictObject({ role: z.literal('outils'), date: Instant, resultats: z.array(ResultatOutilChat).max(20) }),
])
export type MessageChat = z.infer<typeof MessageChat>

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
})
/** Une proposition de création porte 1 à 10 objets ; une collecte n'en porte aucun (le classeur fait foi). */
export const Proposition = PropositionBase.superRefine((p, ctx) => {
  if (p.collecte === null && p.objets.length === 0) ctx.addIssue({ code: 'custom', path: ['objets'], message: 'objets_requis' })
  if (p.collecte !== null && p.objets.length > 0) ctx.addIssue({ code: 'custom', path: ['objets'], message: 'objets_hors_collecte' })
})
export type Proposition = z.infer<typeof Proposition>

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
})
export type Conversation = z.infer<typeof Conversation>

export const ResumeConversation = z.strictObject({ id: ConvId, titre: z.string(), modifieLe: Instant, messages: z.number().int() })
export type ResumeConversation = z.infer<typeof ResumeConversation>
