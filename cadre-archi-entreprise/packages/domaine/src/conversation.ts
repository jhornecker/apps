import { z } from 'zod'
import { CampagneId, RegId, TypeObjet } from './id.ts'
import { TYPES_LIEN } from './liens.ts'
import { DateIso, Instant, Trimestre } from './temps.ts'
import { CibleSaisie, CommandeSaisie, TypeSaisie } from './catalogue-saisie.ts'
import { DebutRun, NatureMontant, NatureRun, SourceMontant } from './budget.ts'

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
  /** Résultat d'une saisie confirmée (« C'est enregistré … ») : posé par le code, jamais par le modèle (UX-E13-L1). */
  z.strictObject({ type: z.literal('resultat'), proposition: IdProposition }),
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

/** Une ligne « avant → après » ; `derive` : ligne calculée par le code (ex. coût total demandé), pas demandée. */
export const LigneSaisie = z.strictObject({ champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee, derive: z.boolean() })
export type LigneSaisie = z.infer<typeof LigneSaisie>

/** Alerte (RG-MOD-08) ou information de la carte : code neutre et paramètres ; le texte est dans `locales/fr`. */
export const SignalSaisie = z.strictObject({ code: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/), parametres: z.record(z.string().max(30), z.union([z.string().max(200), z.number()])) })
export type SignalSaisie = z.infer<typeof SignalSaisie>

export const BilanEtape = z.strictObject({
  commande: CommandeSaisie,
  statut: z.enum(['appliquee', 'inchangee', 'echec', 'non_tentee']),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})
export type BilanEtape = z.infer<typeof BilanEtape>

const LigneSousEnveloppe = z.strictObject({ montant: z.number().int(), nature: NatureMontant, source: SourceMontant, libelle: z.string().max(120).nullable() })

/**
 * Valeur **normalisée par le code** (codes, euros entiers, trimestres) : texte (20 000 caractères au plus), nombre, booléen, nul, liste de
 * textes, sous-enveloppes, run, ou sous-enveloppes avec leur mode (`ajouter` : lignes actuelles + nouvelles ; `remplacer`).
 */
export const ValeurNormalisee = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(LigneSousEnveloppe).max(20),
  z.strictObject({ annuel: z.number().int(), nature: NatureRun, debut: DebutRun }),
  z.strictObject({ mode: z.enum(['ajouter', 'remplacer']), lignes: z.array(LigneSousEnveloppe).max(20) }),
])
export type ValeurNormalisee = z.infer<typeof ValeurNormalisee>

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
})
/**
 * Une proposition porte **exactement un des trois** : 1 à 10 objets (création), une collecte (le classeur fait foi, aucun objet) ou une
 * modification (aucun objet). Sinon `proposition_incoherente`.
 */
export const Proposition = PropositionBase.superRefine((p, ctx) => {
  const genres = (p.objets.length > 0 ? 1 : 0) + (p.collecte === null ? 0 : 1) + (p.modification === null ? 0 : 1)
  if (genres !== 1) ctx.addIssue({ code: 'custom', path: ['objets'], message: 'proposition_incoherente' })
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
