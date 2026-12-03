import { z } from 'zod'
import { IniId } from './id.ts'
import { Personne } from './objets/commun.ts'

/** Trimestre `AAAA-Tn`. */
const TrimestreBrouillon = z.string().regex(/^\d{4}-T[1-4]$/)

/** Nombre maximal de gestes conservés pour annuler/rétablir (les plus anciens sont oubliés). */
export const JOURNAL_BROUILLON_MAX = 200
export const ECARTS_BROUILLON_MAX = 2000
export const POSTITS_BROUILLON_MAX = 500

/**
 * Écart d'une initiative par rapport à la roadmap en vigueur : le brouillon ne copie pas la roadmap, il n'en garde que les écarts.
 * `debut`/`fin` : nouvelle période ; `annulee` : l'initiative est grisée (sera abandonnée à la validation).
 */
export const EcartBrouillon = z.strictObject({
  initiative: IniId,
  debut: TrimestreBrouillon.nullable(),
  fin: TrimestreBrouillon.nullable(),
  annulee: z.boolean(),
})
export type EcartBrouillon = z.infer<typeof EcartBrouillon>

/** Un geste du journal : l'écart avant et après (`null` = pas d'écart), pour l'annuler ou le rétablir. */
export const GesteBrouillon = z.strictObject({
  initiative: IniId,
  avant: EcartBrouillon.nullable(),
  apres: EcartBrouillon.nullable(),
  date: z.string().min(10).max(40),
  auteur: Personne,
})
export type GesteBrouillon = z.infer<typeof GesteBrouillon>

/** Post-it : posé sur la roadmap (`initiative` nul) ou sur une initiative. Suit le brouillon puis la version validée. */
export const PostitBrouillon = z.strictObject({
  id: z.string().regex(/^PI-\d{3,}$/),
  initiative: IniId.nullable(),
  texte: z.string().trim().min(1).max(2000),
  auteur: Personne,
  date: z.string().min(10).max(40),
})
export type PostitBrouillon = z.infer<typeof PostitBrouillon>

/**
 * Brouillon de roadmap : **un seul à la fois**, enregistré automatiquement. `version` croît à chaque écriture (écritures concurrentes
 * détectées). `curseur` : nombre de gestes appliqués (le reste du journal peut être rétabli).
 */
export const BrouillonRoadmap = z.strictObject({
  nom: z.string().trim().min(1).max(200),
  creePar: Personne,
  creeLe: z.string().min(10).max(40),
  modifieLe: z.string().min(10).max(40),
  version: z.number().int().min(1),
  ecarts: z.array(EcartBrouillon).max(ECARTS_BROUILLON_MAX),
  journal: z.array(GesteBrouillon).max(JOURNAL_BROUILLON_MAX),
  curseur: z.number().int().min(0).max(JOURNAL_BROUILLON_MAX),
  postits: z.array(PostitBrouillon).max(POSTITS_BROUILLON_MAX),
})
export type BrouillonRoadmap = z.infer<typeof BrouillonRoadmap>
