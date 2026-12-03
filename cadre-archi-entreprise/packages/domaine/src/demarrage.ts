import { z } from 'zod'
import { trimestreDe, indexDe, type Trimestre } from './consolidation.ts'
import { DateSouhaitee } from './temps.ts'

/**
 * Démarrage décidé d'une initiative (UX-E03-F08) : à six mois près, à la grosse maille, **décidé** (priorités, capacité) et distinct de la
 * date souhaitée (celle du demandeur, gardée pour mémoire). Stocké en trimestre **absolu** (`2026-T2`) pour qu'un démarrage décidé ne glisse
 * pas au changement d'année ; `annee_suivante` reste littéral : « l'an prochain, à affiner », lu comme le premier trimestre de l'année suivante.
 */
export const DEMARRAGE_ANNEE_SUIVANTE = 'annee_suivante'
export const Demarrage = z.union([DateSouhaitee, z.literal(DEMARRAGE_ANNEE_SUIVANTE)])
export type Demarrage = z.infer<typeof Demarrage>

/** Ce qu'on propose et saisit : T1 à T4 de l'année en cours (relatifs) ou « année suivante ». */
export const DEMARRAGES_RELATIFS = ['T1', 'T2', 'T3', 'T4'] as const
export type DemarrageRelatif = (typeof DEMARRAGES_RELATIFS)[number]
export const DemarrageSaisi = z.union([Demarrage, z.enum(DEMARRAGES_RELATIFS)])
export type DemarrageSaisi = z.infer<typeof DemarrageSaisi>

/** `T2` saisi en 2026 devient `2026-T2` ; une valeur déjà absolue ou `annee_suivante` est gardée. */
export const demarrageAbsolu = (saisi: DemarrageSaisi, annee: number): Demarrage =>
  (DEMARRAGES_RELATIFS as readonly string[]).includes(saisi) ? (`${String(annee)}-${saisi}` as Demarrage) : (saisi as Demarrage)

export type DebutDemarrage = {
  readonly debut: Trimestre
  /** Vrai : trimestre décidé (trait plein) ; faux : « année suivante », à affiner (pointillé). */
  readonly decide: boolean
}

/** Trimestre de début d'un démarrage, ou `null` : aucun démarrage (ou « année suivante » sans année de référence). */
export const debutDeDemarrage = (demarrage: string | null | undefined, anneeCourante: number | null): DebutDemarrage | null => {
  if (demarrage === null || demarrage === undefined) return null
  if (demarrage === DEMARRAGE_ANNEE_SUIVANTE) return anneeCourante === null ? null : { debut: trimestreDe(indexDe(`${String(anneeCourante + 1)}-T1`)), decide: false }
  return DateSouhaitee.safeParse(demarrage).success ? { debut: demarrage, decide: true } : null
}

/** Pour l'écriture des fichiers : un démarrage vide n'écrit aucune clé (aucune migration, un référentiel d'avant n'est pas réécrit). */
export const sansDemarrageVide = (valeur: unknown): unknown => {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) return valeur
  const o = valeur as Record<string, unknown>
  if (o['type'] !== 'initiative' || o['demarrage'] !== null) return valeur
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'demarrage'))
}
