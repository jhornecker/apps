import { z } from 'zod'

// Extension Budget (UX-E03) : exercice fiscal, enveloppes capex / opex / revex, coût journalier d'une squad, coefficient projet, seuils de la vue capacitaire.
// Les montants sont des entiers dans l'unité de la devise du référentiel (comme `valeur.cout`). Aucun calcul de budget ici
// (F02 à F04) : schémas, conversions d'exercice et formatage des montants.

const entier = (min: number, max: number) => z.number().int().min(min).max(max)
const montant = z.number().int().min(0).max(1_000_000_000_000)

/** Les placements sont au trimestre : un exercice commence donc au premier mois d'un trimestre civil (janvier par défaut). */
export const DEBUTS_EXERCICE = [1, 4, 7, 10] as const
export const DebutExercice = z.union([z.literal(1), z.literal(4), z.literal(7), z.literal(10)])
export type DebutExercice = z.infer<typeof DebutExercice>

/** Année de départ de l'exercice : « FY2027 » commence en `debutMois` de 2027 (janvier 2027 par défaut). */
export const Exercice = entier(2000, 2200)
export type Exercice = z.infer<typeof Exercice>

const TRIMESTRE = /^(\d{4})-T([1-4])$/

/** Exercice qui porte un trimestre civil `AAAA-Tn`, `null` si le texte n'est pas un trimestre. */
export const exerciceDeTrimestre = (trimestre: string, debutMois: DebutExercice = 1): Exercice | null => {
  const m = TRIMESTRE.exec(trimestre)
  if (m === null) return null
  const annee = Number(m[1])
  const premierMois = (Number(m[2]) - 1) * 3 + 1
  return premierMois >= debutMois ? annee : annee - 1
}

/** Les quatre trimestres civils d'un exercice, dans l'ordre. */
export const trimestresDeExercice = (exercice: Exercice, debutMois: DebutExercice = 1): readonly string[] => {
  const debut = (debutMois - 1) / 3
  return [0, 1, 2, 3].map((i) => {
    const rang = debut + i
    return `${exercice + Math.floor(rang / 4)}-T${(rang % 4) + 1}`
  })
}

/** Rang 1 à 4 d'un trimestre dans son exercice (`T1 FY27` : 1), `null` si ce n'est pas un trimestre. */
export const rangDansExercice = (trimestre: string, debutMois: DebutExercice = 1): number | null => {
  const m = TRIMESTRE.exec(trimestre)
  if (m === null) return null
  return (((Number(m[2]) - 1) - (debutMois - 1) / 3 + 4) % 4) + 1
}

/** Enveloppe d'un exercice : capex (build) et opex (run) ; chaque montant est facultatif. */
export const EnveloppeExercice = z.strictObject({
  exercice: Exercice,
  capex: montant.nullable().default(null),
  opex: montant.nullable().default(null),
})
export type EnveloppeExercice = z.infer<typeof EnveloppeExercice>

/** Enveloppe globale d'un exercice : les mêmes montants et le **revex** (coût de structure, estimé globalement, jamais par portefeuille). */
export const EnveloppeGlobale = z.strictObject({
  exercice: Exercice,
  capex: montant.nullable().default(null),
  opex: montant.nullable().default(null),
  revex: montant.nullable().default(null),
})
export type EnveloppeGlobale = z.infer<typeof EnveloppeGlobale>

const sansDoublon = (liste: readonly { readonly exercice: number }[]): boolean => new Set(liste.map((e) => e.exercice)).size === liste.length

/** Champs de budget d'un portefeuille (`parametrage/portefeuilles.yaml`). Jamais de revex ici. */
export const champsBudgetPortefeuille = {
  /** Coût moyen journalier d'une squad du portefeuille (UX-E03-F06, remplace le coût du j·h) ; nul : le coût global. */
  coutJourSquad: montant.nullable().default(null),
  enveloppes: z.array(EnveloppeExercice).max(20).default([]).refine(sansDoublon, { message: 'exercice_en_double' }),
} as const

/** Coût moyen journalier d'une squad (UX-E03-F06) : remplace le coût du j·h de 300 € de F01. */
export const COUT_JOUR_SQUAD_PAR_DEFAUT = 700
/** Abaque du passage d'un développeur à une équipe projet (PO, QA, chef de projet…) ; ce n'est pas un coût chargé. */
export const COEFFICIENT_PROJET_PAR_DEFAUT = 1.8
export const SEUIL_ALLONGER_TRIMESTRES = 1
export const SEUIL_STAFFER_TRIMESTRES = 3

/** Paramétrage global du budget (`budget` dans `parametrage/portefeuilles.yaml`). */
export const ParametresBudget = z
  .strictObject({
    debutExerciceMois: DebutExercice.default(1),
    coutJourSquad: montant.default(COUT_JOUR_SQUAD_PAR_DEFAUT),
    /** Passage d'un développeur à une équipe projet : multiplie le coût d'un trimestre chiffré en développeurs (UX-E03-F06). */
    coefficientProjet: z.number().min(1).max(10).default(COEFFICIENT_PROJET_PAR_DEFAUT),
    enveloppesGlobales: z.array(EnveloppeGlobale).max(20).default([]).refine(sansDoublon, { message: 'exercice_en_double' }),
    /** Vue capacitaire : trimestres au-dessus de l'enveloppe à partir desquels « allonger » est proposé (au plus), puis « staffer ou supprimer » (au moins). */
    seuilAllongerTrimestres: entier(1, 8).default(SEUIL_ALLONGER_TRIMESTRES),
    seuilStafferTrimestres: entier(2, 8).default(SEUIL_STAFFER_TRIMESTRES),
  })
  .superRefine((p, ctx) => {
    if (p.seuilStafferTrimestres <= p.seuilAllongerTrimestres) ctx.addIssue({ code: 'custom', path: ['seuilStafferTrimestres'], message: 'seuil_staffer_inferieur_au_seuil_allonger' })
  })
export type ParametresBudget = z.infer<typeof ParametresBudget>
export const PARAMETRES_BUDGET_PAR_DEFAUT: ParametresBudget = ParametresBudget.parse({})

/** Clés de budget d'un portefeuille retirées des lectures quand l'extension Budget est inactive. */
export const CLES_BUDGET_PORTEFEUILLE = ['coutJourSquad', 'enveloppes'] as const

/**
 * Compatibilité (UX-E03-F06) : l'ancienne clé `cout_jh` (coût du j·h, `coutJh` après conversion de casse) se lit encore comme `coutJourSquad`,
 * globalement (`budget`) et par portefeuille ; la nouvelle clé l'emporte quand les deux sont présentes. Aucune réécriture du fichier.
 */
export const migrerCoutJh = (brut: unknown): unknown => {
  const renommer = (o: unknown): unknown => {
    if (o === null || typeof o !== 'object' || Array.isArray(o) || !('coutJh' in o)) return o
    const { coutJh, ...reste } = o as Record<string, unknown>
    return 'coutJourSquad' in reste ? reste : { ...reste, coutJourSquad: coutJh }
  }
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) return brut
  const o = brut as Record<string, unknown>
  return {
    ...o,
    ...('budget' in o ? { budget: renommer(o['budget']) } : {}),
    ...(Array.isArray(o['portefeuilles']) ? { portefeuilles: o['portefeuilles'].map(renommer) } : {}),
  }
}

const NBSP = '\u00a0'

/**
 * Montant court, à virgule : « 420 k€ » sous un million, « 1,3 M€ » au-delà (arrondi à l'unité en k€, à une décimale en M€).
 * Seul l'euro porte son symbole ; une autre devise garde son code.
 */
export const formaterMontant = (valeur: number, devise = 'EUR', langue = 'fr'): string => {
  const unite = devise === 'EUR' ? '€' : devise
  const negatif = valeur < 0
  const absolu = Math.abs(valeur)
  const ko = Math.round(absolu / 1000)
  const signe = negatif && ko !== 0 ? '−' : ''
  if (ko < 1000) return `${signe}${new Intl.NumberFormat(langue).format(ko)}${NBSP}k${unite}`
  const mo = new Intl.NumberFormat(langue, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(absolu / 100_000) / 10)
  return `${signe}${mo}${NBSP}M${unite}`
}
