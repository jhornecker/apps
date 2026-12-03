/**
 * Budget de la roadmap (UX-E03-F03), tel que `GET /budget/roadmap` le rend. Tous les montants sont calculés par le serveur (capex linéaire,
 * opex dès le trimestre suivant, revex global, dépassements ligne par ligne) ; ici, seulement des formes et de la présentation.
 */
export type MontantTrimestreApi = { trimestre: string; montant: number }
export type MontantNullableTrimestreApi = { trimestre: string; montant: number | null }

export type LigneBudgetInitiativeApi = {
  initiative: string
  titre: string
  portefeuille: string
  priorite: string | null
  periode: { debut: string; duree: number }
  estime: boolean
  chargeJh: number | null
  capex: number | null
  runAnnuel: number | null
  capexExercice: number | null
  opexExercice: number | null
  coutTroisAns: number | null
}

export type BudgetPortefeuilleApi = {
  portefeuille: string
  capex: number
  opex: number
  enveloppeCapex: number | null
  enveloppeOpex: number | null
  /** Planifié − enveloppe (positif : dépassement) ; `null` sans enveloppe. */
  ecartCapex: number | null
  ecartOpex: number | null
  depasseCapex: boolean
  depasseOpex: boolean
  /** 1,13 = 113 % ; `null` sans enveloppe. */
  partCapex: number | null
  partOpex: number | null
  runAnnuel: number
  chargeJh: number | null
  squads: { nombre: number; dev: number } | null
  capexParTrimestre: readonly MontantTrimestreApi[]
  opexParTrimestre: readonly MontantTrimestreApi[]
  initiatives: readonly LigneBudgetInitiativeApi[]
  nonChiffrees: number
}

export type BudgetGlobalApi = {
  capex: number
  opex: number
  revex: number | null
  total: number
  enveloppe: { capex: number | null; opex: number | null; revex: number | null; total: number | null }
  partCapex: number | null
  partOpex: number | null
  partTotal: number | null
  ecartCapex: number | null
  ecartOpex: number | null
  depasseCapex: boolean
  depasseOpex: boolean
  chargeJh: number | null
  coutJh: number
  capexParTrimestre: readonly MontantTrimestreApi[]
  opexParTrimestre: readonly MontantTrimestreApi[]
  revexParTrimestre: readonly MontantNullableTrimestreApi[]
}

export type BudgetRoadmapApi = {
  exercice: number
  exercices: readonly number[]
  debutExerciceMois: 1 | 4 | 7 | 10
  trimestres: readonly string[]
  devise: string
  avecEnveloppes: boolean
  global: BudgetGlobalApi
  portefeuilles: readonly BudgetPortefeuilleApi[]
}

const NBSP = ' '

/**
 * Montant court à virgule : « 420 k€ » sous un million, « 1,3 M€ » au-delà ; un zéro s'écrit « 0 k€ ». Même règle d'arrondi que le serveur
 * (k€ à l'unité, M€ à une décimale) ; seul l'euro porte son symbole, une autre devise garde son code.
 */
export const montantCourt = (valeur: number, devise = 'EUR', langue = 'fr'): string => {
  const unite = devise === 'EUR' ? '€' : devise
  const absolu = Math.abs(valeur)
  const ko = Math.round(absolu / 1000)
  const signe = valeur < 0 && ko !== 0 ? '−' : ''
  if (ko < 1000) return `${signe}${new Intl.NumberFormat(langue).format(ko)}${NBSP}k${unite}`
  const mo = new Intl.NumberFormat(langue, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(absolu / 100_000) / 10)
  return `${signe}${mo}${NBSP}M${unite}`
}

/** Dépassement signé (« +132 k€ ») : le montant court précédé de « + ». */
export const depassementCourt = (ecart: number, devise = 'EUR', langue = 'fr'): string => `+${montantCourt(ecart, devise, langue)}`

/** Part d'enveloppe en pourcentage entier (1,13 → 113). */
export const pourcentEntier = (part: number): number => Math.round(part * 100)

/** Largeur de jauge (0 à 100) : la part, plafonnée à l'enveloppe entière. */
export const largeurJauge = (part: number | null): number => (part === null ? 0 : Math.max(0, Math.min(100, Math.round(part * 100))))

/** Ton d'une ligne budgétaire : dépassement, dans l'enveloppe, ou sans enveloppe. */
export type TonBudget = 'depasse' | 'ok' | 'neutre'
export const tonBudget = (depasse: boolean, enveloppe: number | null): TonBudget => (depasse ? 'depasse' : enveloppe === null ? 'neutre' : 'ok')

/** Trimestre civil `AAAA-Tn` → rang fiscal 1 à 4 et exercice (année de départ), selon le mois de début d'exercice. */
export const trimestreFiscal = (trimestre: string, debutMois: 1 | 4 | 7 | 10): { exercice: number; rang: number } => {
  const annee = Number(trimestre.slice(0, 4))
  const t = Number(trimestre.slice(6))
  const premierMois = (t - 1) * 3 + 1
  const exercice = premierMois >= debutMois ? annee : annee - 1
  const rang = ((t - 1 - (debutMois - 1) / 3 + 4) % 4) + 1
  return { exercice, rang }
}

/** Le budget d'un portefeuille ; `undefined` s'il n'est pas dans la lecture. */
export const budgetDe = (budget: BudgetRoadmapApi | undefined, code: string): BudgetPortefeuilleApi | undefined => budget?.portefeuilles.find((p) => p.portefeuille === code)

/** Ligne de budget d'une initiative (la bulle de sa barre) ; `undefined` sans coût. */
export const ligneDe = (budget: BudgetRoadmapApi | undefined, initiative: string): LigneBudgetInitiativeApi | undefined =>
  budget?.portefeuilles.flatMap((p) => p.initiatives).find((l) => l.initiative === initiative)
