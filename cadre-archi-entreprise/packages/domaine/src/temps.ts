import { z } from 'zod'

const estDateReelle = (annee: number, mois: number, jour: number): boolean => {
  const date = new Date(Date.UTC(annee, mois - 1, jour))
  return date.getUTCFullYear() === annee && date.getUTCMonth() === mois - 1 && date.getUTCDate() === jour
}

/** Date ISO `AAAA-MM-JJ`, calendrier vérifié (le 30 février est refusé). Jamais d'objet `Date` dans le domaine. */
export const DateIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => estDateReelle(Number(v.slice(0, 4)), Number(v.slice(5, 7)), Number(v.slice(8, 10))), {
    message: 'date_inexistante',
  })
export type DateIso = z.infer<typeof DateIso>

/** Échéance d'initiative : `2027`, `2027-T3` ou `2027-09-30`. */
export const Echeance = z.string().regex(/^\d{4}(-T[1-4]|-\d{2}-\d{2})?$/).refine(
  (v) => v.length !== 10 || DateIso.safeParse(v).success,
  { message: 'date_inexistante' },
)
export type Echeance = z.infer<typeof Echeance>

/** Compare deux dates ISO (ordre lexicographique = ordre chronologique). */
export const compareDatesIso = (a: DateIso, b: DateIso): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/** Date souhaitée par le demandeur, avant tout arbitrage : `2027-T3` (trimestre). */
/** Taille d'une initiative ou d'un lot en nombre de trimestres (entier, 1 à 40) : durée proposée au placement, jamais un engagement. */
export const DureeTrimestres = z.number().int().min(1).max(40)
export type DureeTrimestres = z.infer<typeof DureeTrimestres>

export const DateSouhaitee = z.string().regex(/^\d{4}-T[1-4]$/)
export type DateSouhaitee = z.infer<typeof DateSouhaitee>

/** Instant ISO complet (`2026-11-30T10:15:00.000Z`) : les conversations et l'historique ont des horodatages, les objets des dates. */
export const Instant = z.iso.datetime()
export type Instant = z.infer<typeof Instant>

/** Trimestre `AAAA-Tn` : l'unité de planification (le paramétrage ne connaît que le trimestre). */
export const Trimestre = z.string().regex(/^\d{4}-T[1-4]$/)
export type Trimestre = z.infer<typeof Trimestre>

export const indexDe = (t: Trimestre): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
export const trimestreDe = (i: number): Trimestre => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`

const JOUR_MS = 86_400_000
const enMs = (jour: string): number => Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1, Number(jour.slice(8, 10)))

/** Ajoute `n` jours (négatif : retire) à un jour ISO, en calendrier UTC. */
export const ajouterJours = (jour: DateIso, n: number): DateIso => new Date(enMs(jour) + n * JOUR_MS).toISOString().slice(0, 10)
