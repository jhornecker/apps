import { z } from 'zod'
import { ClicheId, ObjetId } from './id.ts'
import { CodeParametre } from './codes.ts'
import { Personne } from './objets/commun.ts'
import { Instant } from './temps.ts'

// Historique par objet et de la campagne (UX-E04-F03). Pas de second journal : l'historique du dépôt reste la seule trace,
// « champ, avant → après » est calculé par différence de versions successives. Les règles (RG-HIS-01 à 05) suivent ces schémas.

/** Nom du use case qui a écrit (`definirSousEnveloppes`, `restaurerSnapshot`…) : code neutre, libellé dans `locales/fr`. */
export const ActionModification = z.string().regex(/^[a-z][A-Za-z]{2,60}$/)
export type ActionModification = z.infer<typeof ActionModification>

/** Note d'une écriture, rangée avec la version archivée par l'écriture (jamais dans le fichier de l'objet, jamais fournie par le client). */
export const NoteModification = z.strictObject({
  action: ActionModification,
  /** Motif saisi (réduction F06, restauration…) ; rendu comme texte. */
  motif: z.string().trim().min(1).max(500).nullable().default(null),
  /** Snapshot restauré, quand l'écriture vient d'une restauration (F04). */
  snapshot: ClicheId.nullable().default(null),
})
export type NoteModification = z.infer<typeof NoteModification>

/** Valeur affichable d'un champ : scalaire (RG-HIS-03). */
export const ValeurHistorique = z.union([z.number(), z.string(), z.boolean(), z.null()])
export type ValeurHistorique = z.infer<typeof ValeurHistorique>

export const ChangementChamp = z.strictObject({
  /** Clé camelCase du schéma (`coutTotalAlloue`, `enveloppe`…). */
  champ: z.string().min(1).max(60),
  /** Ligne d'un tableau à code : portefeuille ou fonction transverse ; nul pour un champ simple. */
  cle: CodeParametre.nullable(),
  avant: ValeurHistorique,
  apres: ValeurHistorique,
})
export type ChangementChamp = z.infer<typeof ChangementChamp>

export const TypeSuivi = z.enum(['initiative', 'exercice'])
export type TypeSuivi = z.infer<typeof TypeSuivi>

export const LigneHistorique = z.strictObject({
  instant: Instant,
  auteur: Personne,
  horsApplication: z.boolean(),
  objet: ObjetId,
  typeObjet: TypeSuivi,
  ...ChangementChamp.shape,
  note: NoteModification.nullable(),
})
export type LigneHistorique = z.infer<typeof LigneHistorique>

/** Champs suivis par l'historique de la campagne (V3-6). */
export const CHAMPS_SUIVIS = {
  initiative: ['priorite', 'rang', 'statutBudget', 'sousEnveloppes', 'coutTotalAlloue', 'run', 'demarrage', 'dureeTrimestres', 'etalement', 'transversesPct'],
  exercice: [
    'statut', 'enveloppe', 'fraisStructure', 'runExistant', 'tjInterne', 'joursProductifsEtpAn', 'accompagnementExternePct',
    'plafondMonteeChargePct', 'coutIntegrationEtpJours', 'debutMois', 'portefeuilles', 'transverses',
  ],
} as const
