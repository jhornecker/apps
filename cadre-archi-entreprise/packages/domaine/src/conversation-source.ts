import { z } from 'zod'
import { Instant } from './temps.ts'
import { CibleSaisie, TypeSaisie } from './catalogue-saisie.ts'
import { GenreSource } from './historique.ts'
import { ExtraitAppui, FichierId } from './conversation-base.ts'
import { ValeurSaisie } from './conversation-valeur.ts'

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
