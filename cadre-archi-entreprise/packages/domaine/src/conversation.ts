import { z } from 'zod'
import { Instant } from './temps.ts'
import { ConvId, FichierChat, IdProposition, MAX_FICHIERS_CHAT, MAX_RANGS_FICHIER_CHAT, MessageChat } from './conversation-base.ts'
import { LectureSource } from './conversation-source.ts'
import { CollecteProposee, CreationProposee, ModificationProposee, ObjetPropose, PrealableSaisie, RaisonAnnulation, STATUTS_PROPOSITION_CHAT, SyntheseObjet } from './conversation-saisie.ts'
import { CorrespondanceValeur } from './conversation-correspondance.ts'
import { MasseProposee } from './conversation-masse.ts'
import { LectureTableau } from './conversation-tableau.ts'
import { CommandeProposee } from './conversation-commande.ts'
export * from './conversation-commande.ts'
export * from './conversation-base.ts'
export * from './conversation-valeur.ts'
export * from './conversation-source.ts'
export * from './conversation-saisie.ts'
export * from './conversation-correspondance.ts'
export * from './conversation-source-masse.ts'
export * from './conversation-masse.ts'
export * from './conversation-tableau.ts'

/**
 * Conversation de l'assistant (L3-E01) : contrat de **stockage** par utilisateur, hors du référentiel des objets. Ce n'est
 * pas un type d'objet (pas d'ADR) : aucune conversation n'est indexée ni liée à un objet métier.
 */

/** `Instant` vit dans `temps.ts` (UX-E04-F03) ; réexporté ici pour ne casser aucun import. */
export { Instant }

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
  /** Mise à jour en masse par segment (UX-E13-L4) ou depuis une source (L5, L6) ; nulle pour une création, une collecte, une modification : une proposition d'avant se relit. */
  masse: MasseProposee.nullable().default(null),
  /** UX-E18-F08 : une commande du catalogue proposée par l'assistant ; nulle pour les autres genres. */
  commande: CommandeProposee.nullable().default(null),
  /** UX-E13-L6 (§ 22) : posée par le code quand il annule la proposition (fichier retiré) ; nulle sinon. Une raison suppose le statut `annulee`. */
  raisonAnnulation: RaisonAnnulation.nullable().default(null),
})
/**
 * Une proposition porte **exactement un des cinq** (dont une commande du catalogue, UX-E18-F08) : 1 à 10 objets (création), une collecte (le classeur fait foi, aucun objet), une
 * modification (aucun objet) ou une masse (aucun objet). Une `creation` suppose des objets, de mêmes clés ; des `prealables` suppose une création,
 * une modification ou une masse (une valeur créée pour tout un segment). Sinon `proposition_incoherente`.
 */
export const Proposition = PropositionBase.superRefine((p, ctx) => {
  const incoherent = (): void => ctx.addIssue({ code: 'custom', path: ['objets'], message: 'proposition_incoherente' })
  const genres = (p.objets.length > 0 ? 1 : 0) + (p.collecte === null ? 0 : 1) + (p.modification === null ? 0 : 1) + (p.masse === null ? 0 : 1) + (p.commande === null ? 0 : 1)
  if (genres !== 1) incoherent()
  if (p.creation !== null) {
    const cles = (l: readonly { cle: string }[]): string => l.map((x) => x.cle).join(',')
    if (p.objets.length === 0 || cles(p.creation.objets) !== cles(p.objets)) incoherent()
  }
  if (p.prealables.length > 0 && p.collecte !== null) incoherent()
  if (p.raisonAnnulation !== null && p.statut !== 'annulee') ctx.addIssue({ code: 'custom', path: ['raisonAnnulation'], message: 'raison_sans_annulation' })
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
  fichiers: z.array(FichierChat).max(MAX_RANGS_FICHIER_CHAT),
  propositions: z.array(Proposition).max(100).default([]),
  /** Valeurs inconnues et choix de l'utilisateur (UX-E13-L2) : jamais dans le référentiel. */
  correspondances: z.array(CorrespondanceValeur).max(50).default([]),
  /** Lectures de sources (UX-E13-L3), réutilisées sans nouvel appel au modèle ; jamais rendues au client, jamais dans le référentiel. */
  lectures: z.array(LectureSource).max(20).default([]),
  /** Tableaux lus (UX-E13-L5), 10 au plus, réutilisés sans nouvel appel au modèle ; jamais rendus au client (seulement leurs questions), jamais dans le référentiel. */
  tableaux: z.array(LectureTableau).max(10).default([]),
}).superRefine((c, ctx) => {
  const mal = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message })
  // § 22 : 3 fichiers actifs au plus ; un fichier retiré garde son rang (jamais réutilisé) mais plus aucun contenu ; un rang n'apparaît qu'une fois.
  if (c.fichiers.filter((f) => f.retireLe === null).length > MAX_FICHIERS_CHAT) mal(['fichiers'], 'trop_de_fichiers_actifs')
  if (new Set(c.fichiers.map((f) => f.id)).size !== c.fichiers.length) mal(['fichiers'], 'rang_en_double')
  c.fichiers.forEach((f, i) => { if (f.retireLe !== null && f.passages.length > 0) mal(['fichiers', i, 'passages'], 'fichier_retire_avec_contenu') })
})
export type Conversation = z.infer<typeof Conversation>

export const ResumeConversation = z.strictObject({ id: ConvId, titre: z.string(), modifieLe: Instant, messages: z.number().int() })
export type ResumeConversation = z.infer<typeof ResumeConversation>
