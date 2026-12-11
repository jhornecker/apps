import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { Instant } from './temps.ts'

/**
 * Lot d'écriture (LLD `docs/lld/mcp-ecriture.md`) : une suite d'opérations préparées par un agent (MCP) ou par l'assistant de Cadre, simulée,
 * validée par un humain, appliquée, puis annulable. Ce module ne porte que les types et les règles pures ; l'écriture passe par les commandes.
 */

export const LotEcritureId = z.string().regex(/^LOT-\d{1,6}$/).brand<'LOT_ECRITURE'>()
export type LotEcritureId = z.infer<typeof LotEcritureId>

export const CANAUX_LOT_ECRITURE = ['mcp', 'chat'] as const
export const CanalLotEcriture = z.enum(CANAUX_LOT_ECRITURE)
export type CanalLotEcriture = z.infer<typeof CanalLotEcriture>

export const STATUTS_LOT_ECRITURE = ['simule', 'en_attente_validation', 'refuse', 'expire', 'valide', 'en_cours', 'applique', 'applique_partiel', 'interrompu', 'annule', 'annule_partiel'] as const
export const StatutLotEcriture = z.enum(STATUTS_LOT_ECRITURE)
export type StatutLotEcriture = z.infer<typeof StatutLotEcriture>

/** Limites de volume (LLD § 7). */
export const LIMITES_LOT_ECRITURE = {
  operations: 2000,
  operationsParAppel: 200,
  ouvertsParUtilisateur: 3,
  appliquesParHeure: 10,
  validiteSimuleMin: 120,
  annulationJours: 30,
  paquet: 100,
} as const

/** Identifiant d'un objet dans le système source (`A-123`) : texte court, sans retour à la ligne. */
export const ReferenceExterne = z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/)
/** Nom d'un système source (`cmdb`, `gta`, `kabeen`) : code neutre. */
export const SystemeSource = CodeParametre

/** `references` d'une application, d'une initiative ou d'une équipe : un identifiant par système, 5 systèmes au plus. */
export const References = z.record(SystemeSource, ReferenceExterne).refine((r) => Object.keys(r).length <= 5, { message: 'trop_de_references' })
export type References = z.infer<typeof References>

/** Trimestre `AAAA-Tn`. */
const TrimestreLot = z.string().regex(/^\d{4}-T[1-4]$/)

/** Relevé de consommé réel d'une équipe pour un trimestre (LLD § 6.3, décision Q2 : équipe × trimestre). Un relevé remplace le précédent. */
export const ConsommeReel = z.strictObject({
  equipe: CodeParametre,
  trimestre: TrimestreLot,
  jours: z.number().finite().min(0).max(100_000),
  euros: z.number().finite().min(0).max(1_000_000_000).nullable().default(null),
  source: SystemeSource,
  releveLe: Instant,
})
export type ConsommeReel = z.infer<typeof ConsommeReel>

/** Désignation d'un objet existant : identifiant Cadre, référence externe, ou clé d'une opération du même lot (`@app-12`). */
export const CibleLotEcriture = z.union([
  z.strictObject({ id: z.string().regex(/^[A-Z]{1,4}-\d{2,}(?:-L\d+)?$/) }),
  z.strictObject({ reference: z.strictObject({ systeme: SystemeSource, id: ReferenceExterne }) }),
  z.strictObject({ cle: z.string().regex(/^[a-z0-9_-]{1,40}$/) }),
])
export type CibleLotEcriture = z.infer<typeof CibleLotEcriture>

const CleOperation = z.string().regex(/^[a-z0-9_-]{1,40}$/)
const Champs = z.record(z.string().max(60), z.unknown())
const TYPES_ECRITURE = ['application', 'initiative', 'enjeu', 'gap'] as const

/** Une opération d'un lot. Jamais de suppression, de statut final, de droit ni de paramétrage hors équipes et correspondances (LLD § 3.2). */
export const OperationLotEcriture = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('creer'), cle: CleOperation, type: z.enum(TYPES_ECRITURE), champs: Champs, references: References.optional() }),
  z.strictObject({ op: z.literal('modifier'), cible: CibleLotEcriture, champs: Champs, references: References.optional() }),
  z.strictObject({ op: z.literal('equipe'), code: CodeParametre, champs: Champs, references: References.optional() }),
  z.strictObject({ op: z.literal('consomme'), releve: ConsommeReel.omit({ releveLe: true }) }),
  z.strictObject({ op: z.literal('correspondance'), systeme: SystemeSource, liste: z.string().max(60), source: z.string().min(1).max(120), cadre: z.string().min(1).max(120) }),
  z.strictObject({ op: z.literal('lier'), de: CibleLotEcriture, type: z.enum(['touche', 'vise', 'sert']), vers: CibleLotEcriture }),
])
export type OperationLotEcriture = z.infer<typeof OperationLotEcriture>

/** Opérations qu'un appel peut envoyer : validées par lots de 200, et le lot entier ne dépasse pas 2 000. */
export const OperationsLotEcriture = z.array(OperationLotEcriture).min(1).max(LIMITES_LOT_ECRITURE.operationsParAppel)

/** Moyen par lequel un humain a validé un lot (trace, LLD § 5.1). */
export const MoyenValidation = z.enum(['elicitation', 'carte_chat', 'page_cadre'])
export type MoyenValidation = z.infer<typeof MoyenValidation>

const SUIVANTS: Readonly<Record<StatutLotEcriture, readonly StatutLotEcriture[]>> = {
  simule: ['simule', 'en_attente_validation', 'expire'],
  en_attente_validation: ['simule', 'valide', 'refuse', 'expire'],
  refuse: [],
  expire: [],
  valide: ['en_cours'],
  en_cours: ['applique', 'applique_partiel', 'interrompu'],
  interrompu: ['en_cours', 'applique_partiel'],
  applique: ['annule', 'annule_partiel'],
  applique_partiel: ['annule', 'annule_partiel'],
  annule: [],
  annule_partiel: [],
}

/** Cycle de vie d'un lot : transitions autorisées uniquement. */
export const transitionLotPermise = (de: StatutLotEcriture, vers: StatutLotEcriture): boolean => SUIVANTS[de].includes(vers)

/** Un lot non encore validé se fige à la validation : le seul état d'où l'on peut modifier les opérations est `simule`. */
export const lotEcritureModifiable = (statut: StatutLotEcriture): boolean => statut === 'simule'

const minutes = (a: Instant, b: Instant): number => (Date.parse(b) - Date.parse(a)) / 60_000

/** Un lot simulé ou en attente expire après 2 heures sans validation. */
export const lotEcritureExpire = (statut: StatutLotEcriture, creeLe: Instant, maintenant: Instant): boolean =>
  (statut === 'simule' || statut === 'en_attente_validation') && minutes(creeLe, maintenant) >= LIMITES_LOT_ECRITURE.validiteSimuleMin

/** Annulation ouverte 30 jours après l'application. */
export const annulationOuverte = (statut: StatutLotEcriture, appliqueLe: Instant | null, maintenant: Instant): boolean =>
  (statut === 'applique' || statut === 'applique_partiel') && appliqueLe !== null && minutes(appliqueLe, maintenant) < LIMITES_LOT_ECRITURE.annulationJours * 24 * 60

/** Les opérations d'un lot ne dépassent pas 2 000 (tous appels confondus). */
export const volumeLotPermis = (dejaPrepare: number, ajoute: number): boolean => dejaPrepare + ajoute <= LIMITES_LOT_ECRITURE.operations
