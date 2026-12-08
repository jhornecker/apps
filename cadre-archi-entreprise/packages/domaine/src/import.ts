import { z } from 'zod'
import { DateIso } from './temps.ts'
import { DecisionId, LotIniId as IdLotInitiative, ObjetId } from './id.ts'
import { Personne } from './objets/commun.ts'

/** Lot d'import : `IMP-AAAA-NNN` (numéro d'ordre dans l'année du dépôt). */
export const LotId = z.string().regex(/^IMP-\d{4}-\d{3,}$/).brand<'IMP'>()
export type LotId = z.infer<typeof LotId>

/** Types d'objets qu'un gabarit xlsx sait importer. */
export const TYPES_IMPORTABLES = ['regle', 'enjeu', 'application', 'gap', 'initiative', 'capacite'] as const
export const TypeImportable = z.enum(TYPES_IMPORTABLES)
export type TypeImportable = z.infer<typeof TypeImportable>

/**
 * Types qu'un classeur xlsx prépare : les objets importables et le **lot d'initiative** (feuille `lots`, L4-E01-F04). Un lot n'est pas
 * un objet du référentiel : il entre dans le fichier de son initiative, avec un ID attribué par l'outil. L'assistant ne l'extrait jamais.
 */
export const TYPES_PREPARES = [...TYPES_IMPORTABLES, 'lot'] as const
export const TypePrepare = z.enum(TYPES_PREPARES)
export type TypePrepare = z.infer<typeof TypePrepare>

export const CODES_ERREUR_LIGNE = [
  'requis',
  'code_inconnu',
  'nombre_invalide',
  'date_invalide',
  'id_invalide',
  'valeur_invalide',
  'id_famille_incoherente',
  'lien_cible_inconnue',
] as const
export const ErreurLigne = z.strictObject({ colonne: z.string(), code: z.enum(CODES_ERREUR_LIGNE) })
export type ErreurLigne = z.infer<typeof ErreurLigne>

export const NATURES_DOUBLON = ['id_fichier', 'id_referentiel', 'titre_proche'] as const
export const Doublon = z.strictObject({ nature: z.enum(NATURES_DOUBLON), avec: z.string() })
export type Doublon = z.infer<typeof Doublon>

/**
 * Avertissement d'une ligne (UX-E11-F02) : jamais bloquant. `extension_inactive` : la colonne relève d'une extension désactivée (Budget),
 * elle est lue mais ignorée, rien n'est écrit pour elle.
 */
export const CODES_AVERTISSEMENT_LIGNE = ['extension_inactive'] as const
export const AvertissementLigne = z.strictObject({ colonne: z.string(), code: z.enum(CODES_AVERTISSEMENT_LIGNE) })
export type AvertissementLigne = z.infer<typeof AvertissementLigne>

/** `arbitre` : l'objet n'entre pas dans le référentiel, un ADR (brouillon) tranchera. */
export const StatutObjetPrepare = z.enum(['a_revoir', 'valide', 'rejete', 'fusionne', 'arbitre'])
export type StatutObjetPrepare = z.infer<typeof StatutObjetPrepare>

export const NATURES_SIGNAL = ['doublon', 'contradiction', 'lien_suppose'] as const
/** Signal de l'agent. `avec` : ID d'objets du référentiel, vérifiés par le code (jamais pris tels quels du modèle). */
export const Signal = z.strictObject({
  nature: z.enum(NATURES_SIGNAL),
  avec: z.array(z.string().max(64)).max(20),
  detail: z.string().max(500).default(''),
})
export type Signal = z.infer<typeof Signal>

/** Passage du document d'où vient un objet proposé. Texte non fiable : toujours affiché échappé. */
export const SourceObjet = z.strictObject({ document: z.string().max(120), repere: z.string().max(120), extrait: z.string().max(600) })
export type SourceObjet = z.infer<typeof SourceObjet>

export const ORIGINES_OBJET = ['gabarit', 'assistant'] as const
export const FORMATS_DOCUMENT = ['pptx', 'docx', 'pdf', 'md', 'xlsx', 'txt'] as const
export const DocumentVerse = z.strictObject({ nom: z.string().max(120), format: z.enum(FORMATS_DOCUMENT), caracteres: z.number().int().min(0) })
export type DocumentVerse = z.infer<typeof DocumentVerse>

/** Cellules normalisées en texte (listes séparées par `;`) : seule forme relue, corrigée et réinterprétée. */
export const ObjetPrepare = z.strictObject({
  /** `feuille:ligne` : la ligne du fichier. */
  cle: z.string().regex(/^[a-z]+:\d+$/),
  type: TypePrepare,
  feuille: z.string(),
  ligne: z.number().int().min(1),
  id: z.string(),
  statut: StatutObjetPrepare,
  brut: z.record(z.string(), z.string()),
  erreurs: z.array(ErreurLigne),
  doublons: z.array(Doublon),
  /** Avertissements non bloquants (colonne d'une extension inactive, UX-E11-F02). */
  avertissements: z.array(AvertissementLigne).default([]),
  /** Objet du référentiel créé ou mis à jour par la validation ou la fusion. */
  integreAvec: z.union([ObjetId, IdLotInitiative]).nullable().default(null),
  /** `assistant` : objet proposé par l'IA (sans ID : il le reçoit à l'intégration). Les lots d'avant l'extraction sont `gabarit`. */
  origine: z.enum(ORIGINES_OBJET).default('gabarit'),
  source: SourceObjet.nullable().default(null),
  signaux: z.array(Signal).default([]),
  /** ADR de l'arbitrage (statut `arbitre`). */
  adr: DecisionId.nullable().default(null),
})
export type ObjetPrepare = z.infer<typeof ObjetPrepare>

export const LotImport = z.strictObject({
  id: LotId,
  fichier: z.string(),
  auteur: Personne,
  deposeLe: DateIso,
  objets: z.array(ObjetPrepare),
  documents: z.array(DocumentVerse).default([]),
  /** Trace de l'extraction : modèle et version du prompt (la trace complète est dans le journal IA). */
  modele: z.string().max(120).nullable().default(null),
  versionPrompt: z.string().max(20).nullable().default(null),
})
export type LotImport = z.infer<typeof LotImport>

export const ResumeLot = z.strictObject({
  id: LotId,
  fichier: z.string(),
  auteur: Personne,
  deposeLe: DateIso,
  total: z.number().int(),
  aRevoir: z.number().int(),
  valides: z.number().int(),
  rejetes: z.number().int(),
  fusionnes: z.number().int(),
  arbitres: z.number().int().default(0),
  avecErreurs: z.number().int(),
  avecDoublons: z.number().int(),
})
export type ResumeLot = z.infer<typeof ResumeLot>
