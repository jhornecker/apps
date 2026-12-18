import { z } from 'zod'
import { EnjId, RegId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne, PersonneDesignee } from './commun.ts'

/** UX-E42 : `abandonne` n'existe plus, remplacé par la dépréciation (champ `depreciation`, statut inchangé). Un ancien fichier est converti à la lecture. */
export const StatutEnjeu = z.enum(['propose', 'valide'])

/**
 * UX-E42 (LLD `docs/lld/depreciation.md`) : dépréciation d'un enjeu ou d'un résultat clé. Posée et retirée par les seules commandes
 * `deprecierEnjeu`, `retablirEnjeu`, `deprecierResultatCle`, `retablirResultatCle` ; jamais modifiable par `modifierObjet`.
 */
export const MotifDepreciation = z.string().trim().min(1).max(500)
export const Depreciation = z.strictObject({
  le: DateIso,
  par: Personne,
  motif: MotifDepreciation,
  /** Enjeu dont la dépréciation a emporté celui-ci (résultat clé, opérationnel) ; nul : déprécié seul. */
  cascade: EnjId.nullable().default(null),
})
export type Depreciation = z.infer<typeof Depreciation>
export const OrigineEnjeu = z.enum(['sdsi', 'initiative'])
/** Un enjeu stratégique se décline en enjeux opérationnels (lien `repond_a`), qui portent les résultats clés. */
export const NiveauEnjeu = z.enum(['strategique', 'operationnel'])
export type NiveauEnjeu = z.infer<typeof NiveauEnjeu>

export const ModeMesure = z.enum(['calcule', 'saisi', 'jalon'])
export type ModeMesure = z.infer<typeof ModeMesure>
export const UniteResultat = z.enum(['pourcentage', 'nombre', 'euros', 'heures', 'jours', 'minutes'])
export type UniteResultat = z.infer<typeof UniteResultat>

/** Catalogue fermé des calculs « par Cadre » (V1) : le serveur les évalue à la lecture, jamais de formule libre. */
export const CodeCalcul = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('part_applications_etiquette'), etiquette: z.string().trim().min(1).max(60) }),
  z.strictObject({ code: z.literal('part_applications_hors_support'), critiques: z.boolean() }),
  z.strictObject({ code: z.literal('part_applications_conformes'), regle: RegId }),
])
export type CodeCalcul = z.infer<typeof CodeCalcul>

const nombre = z.number().finite()

/** Résultats clés **actifs** (non dépréciés) au plus par enjeu ; le tableau en garde au plus `MAX_RESULTATS_CLES_STOCKES` (dépréciés compris). */
export const MAX_RESULTATS_CLES = 5
export const MAX_RESULTATS_CLES_STOCKES = 20

type AnomalieResultat = readonly [path: string, message: string]
type ResultatBrut = { readonly mode: string; readonly unite: string; readonly depart: number | null; readonly actuel: number | null; readonly cible: number | null; readonly calcul: unknown }

const anomaliesJalon = (r: ResultatBrut): readonly AnomalieResultat[] => [
  ...(r.unite !== 'nombre' ? [['unite', 'jalon_sans_unite'] as const] : []),
  ...(r.cible !== null && (!Number.isInteger(r.cible) || r.cible < 1) ? [['cible', 'jalon_entier'] as const] : []),
  ...(r.actuel !== null && (!Number.isInteger(r.actuel) || r.actuel < 0 || (r.cible !== null && r.actuel > r.cible)) ? [['actuel', 'jalon_borne'] as const] : []),
]

const anomaliesResultat = (r: ResultatBrut): readonly AnomalieResultat[] => [
  ...(r.mode === 'calcule' && r.calcul === null ? [['calcul', 'requis'] as const] : []),
  ...(r.mode !== 'calcule' && r.calcul !== null ? [['calcul', 'interdit'] as const] : []),
  ...(r.mode === 'calcule' && r.actuel !== null ? [['actuel', 'non_stocke'] as const] : []),
  ...(r.cible === null && (r.depart !== null || r.actuel !== null) ? [['cible', 'requis'] as const] : []),
  ...(r.mode === 'jalon' ? anomaliesJalon(r) : []),
]

export const ResultatCle = z
  .strictObject({
    /** Local à l'enjeu (`KR-1`), posé par le code. */
    id: z.string().regex(/^KR-\d{1,2}$/),
    libelle: z.string().trim().min(1).max(120),
    mode: ModeMesure,
    unite: UniteResultat.default('nombre'),
    depart: nombre.nullable().default(null),
    /** `calcule` : toujours nul en stockage (calculé à la lecture). */
    actuel: nombre.nullable().default(null),
    /** Nul seulement pour un résultat « à fixer » (migration) : alors départ et actuel sont nuls aussi. */
    cible: nombre.nullable().default(null),
    /** Nulle : horizon de l'enjeu. */
    echeance: DateIso.nullable().default(null),
    calcul: CodeCalcul.nullable().default(null),
    misAJourLe: DateIso.nullable().default(null),
    depreciation: Depreciation.nullable().default(null),
  })
  .superRefine((r, ctx) => {
    for (const [path, message] of anomaliesResultat(r)) ctx.addIssue({ code: 'custom', path: [path], message })
  })
export type ResultatCle = z.infer<typeof ResultatCle>

export const Enjeu = z.strictObject({
  id: EnjId,
  type: z.literal('enjeu'),
  statut: StatutEnjeu,
  /** Lecture tolérante des anciens fichiers : sans niveau, un enjeu est opérationnel. */
  niveau: NiveauEnjeu.default('operationnel'),
  origine: OrigineEnjeu,
  porteur: PersonneDesignee.nullable().default(null),
  /** Ancien indicateur texte : lu et ignoré jusqu'à la migration `enjeux_okr`, qui le convertit en résultat clé. Plus modifiable. */
  indicateur: z.string().trim().min(1).nullable().default(null),
  horizon: z.number().int().min(2000).max(2100).nullable().default(null),
  resultatsCles: z.array(ResultatCle).max(MAX_RESULTATS_CLES_STOCKES).default([]),
  depreciation: Depreciation.nullable().default(null),
  ...champsCommuns,
})
export type Enjeu = z.infer<typeof Enjeu>

/** UX-E42 : un enjeu ou un résultat clé est actif tant qu'il n'est pas déprécié. */
export const enjeuActif = (o: { readonly depreciation: Depreciation | null }): boolean => o.depreciation === null
