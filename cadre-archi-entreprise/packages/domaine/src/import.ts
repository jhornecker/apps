import { z } from 'zod'
import { DateIso } from './temps.ts'
import { ObjetId } from './id.ts'
import { Personne } from './objets/commun.ts'

/** Lot d'import : `IMP-AAAA-NNN` (numéro d'ordre dans l'année du dépôt). */
export const LotId = z.string().regex(/^IMP-\d{4}-\d{3,}$/).brand<'IMP'>()
export type LotId = z.infer<typeof LotId>

/** Types d'objets qu'un gabarit xlsx sait importer. */
export const TYPES_IMPORTABLES = ['regle', 'enjeu', 'application', 'gap', 'initiative'] as const
export const TypeImportable = z.enum(TYPES_IMPORTABLES)
export type TypeImportable = z.infer<typeof TypeImportable>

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

export const StatutObjetPrepare = z.enum(['a_revoir', 'valide', 'rejete', 'fusionne'])
export type StatutObjetPrepare = z.infer<typeof StatutObjetPrepare>

/** Cellules normalisées en texte (listes séparées par `;`) : seule forme relue, corrigée et réinterprétée. */
export const ObjetPrepare = z.strictObject({
  /** `feuille:ligne` : la ligne du fichier. */
  cle: z.string().regex(/^[a-z]+:\d+$/),
  type: TypeImportable,
  feuille: z.string(),
  ligne: z.number().int().min(1),
  id: z.string(),
  statut: StatutObjetPrepare,
  brut: z.record(z.string(), z.string()),
  erreurs: z.array(ErreurLigne),
  doublons: z.array(Doublon),
  /** Objet du référentiel créé ou mis à jour par la validation ou la fusion. */
  integreAvec: ObjetId.nullable().default(null),
})
export type ObjetPrepare = z.infer<typeof ObjetPrepare>

export const LotImport = z.strictObject({
  id: LotId,
  fichier: z.string(),
  auteur: Personne,
  deposeLe: DateIso,
  objets: z.array(ObjetPrepare),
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
  avecErreurs: z.number().int(),
  avecDoublons: z.number().int(),
})
export type ResumeLot = z.infer<typeof ResumeLot>
