/**
 * Budget d'une initiative (UX-E03-F02), tel que `GET /budget/initiatives/:id` le rend. **Aucun calcul métier ici** : le serveur donne capex,
 * opex, charge, coût sur 3 ans, part d'enveloppe, coût des lots et écart ; ce module ne fait que du formatage (montants en k€ / M€, trimestres
 * fiscaux) et de la géométrie de grille. Le front n'importe pas le domaine : `formaterMontant` reprend la règle du domaine (un test la fige).
 */
export type PlacementBudgetApi = { debut: string; duree: number }
export type MontantTrimestreApi = { trimestre: string; montant: number }
export type LotBudgetApi = {
  id: string | null; titre: string | null; statut: string; chargeJh: number | null; cout: number | null
  placement: PlacementBudgetApi | null; capexParTrimestre: readonly MontantTrimestreApi[]
}
export type LigneExerciceApi = { exercice: number; capex: number; opex: number; enveloppeCapex: number | null; partEnveloppe: number | null }
export type BudgetInitiativeApi = {
  initiative: { id: string; titre: string; portefeuille: string | null }
  devise: string; coutJh: number; estime: boolean
  capex: number | null; opexAnnuel: number | null; chargeJh: number | null; coutTroisAns: number | null
  periode: PlacementBudgetApi | null; source: 'scenario' | 'souhaite' | null
  exercices: readonly LigneExerciceApi[]
  partEnveloppe: { exercice: number; part: number | null; enveloppe: number | null } | null
  lots: readonly LotBudgetApi[]
  ecartLots: { build: number; sommeLots: number; ecart: number; lotsNonChiffres: number; signale: boolean } | null
  capexParTrimestre: readonly MontantTrimestreApi[]
  opexParTrimestre: readonly MontantTrimestreApi[]
}

const NBSP = ' '

/** Montant court : « 420 k€ » sous un million, « 1,3 M€ » au-delà (même règle que `formaterMontant` du domaine). */
export const formaterMontant = (valeur: number, devise = 'EUR', langue = 'fr'): string => {
  const unite = devise === 'EUR' ? '€' : devise
  const absolu = Math.abs(valeur)
  const ko = Math.round(absolu / 1000)
  const signe = valeur < 0 && ko !== 0 ? '−' : ''
  if (ko < 1000) return `${signe}${new Intl.NumberFormat(langue).format(ko)}${NBSP}k${unite}`
  const mo = new Intl.NumberFormat(langue, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(absolu / 100_000) / 10)
  return `${signe}${mo}${NBSP}M${unite}`
}

const TRIMESTRE = /^(\d{4})-T([1-4])$/
const indexDe = (t: string): number | null => {
  const m = TRIMESTRE.exec(t)
  return m === null ? null : Number(m[1]) * 4 + Number(m[2]) - 1
}
const trimestreDe = (i: number): string => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`

/** Exercice fiscal (année de départ) et rang 1 à 4 d'un trimestre civil, l'exercice commençant en `debutMois` (1, 4, 7 ou 10). */
export const fiscalDe = (trimestre: string, debutMois: number): { exercice: number; rang: number } | null => {
  const m = TRIMESTRE.exec(trimestre)
  if (m === null) return null
  const annee = Number(m[1])
  const q = Number(m[2])
  const decalage = (debutMois - 1) / 3
  return { exercice: (q - 1) * 3 + 1 >= debutMois ? annee : annee - 1, rang: ((q - 1 - decalage + 4) % 4) + 1 }
}

/** Morceaux du libellé « T1 FY27 » (le gabarit traduit vit dans `locales/fr/budget_initiative.json`). */
export const partiesFiscales = (trimestre: string, debutMois: number): { rang: number; fy: string } | null => {
  const f = fiscalDe(trimestre, debutMois)
  return f === null ? null : { rang: f.rang, fy: String(f.exercice).slice(2) }
}

export const finDePlacement = (p: PlacementBudgetApi): string => trimestreDe((indexDe(p.debut) ?? 0) + Math.max(1, p.duree) - 1)
/** Premier trimestre d'opex : celui qui suit la fin de l'initiative. */
export const debutOpex = (p: PlacementBudgetApi): string => trimestreDe((indexDe(finDePlacement(p)) ?? 0) + 1)

/** Fenêtre de huit trimestres (deux exercices) qui commence au premier trimestre de l'exercice du début de la période. */
export const fenetreBudget = (debut: string, debutMois: number): readonly string[] => {
  const i = indexDe(debut)
  const f = fiscalDe(debut, debutMois)
  if (i === null || f === null) return []
  const premier = i - (f.rang - 1)
  return Array.from({ length: 8 }, (_, k) => trimestreDe(premier + k))
}

/** Colonne (1 = premier trimestre) et étendue d'un placement dans la fenêtre ; `null` s'il n'y est pas du tout, coupé au bord sinon. */
export const placeDansFenetreBudget = (fenetre: readonly string[], p: PlacementBudgetApi): { colonne: number; etendue: number } | null => {
  const debut = indexDe(p.debut)
  const premier = indexDe(fenetre[0] ?? '')
  if (debut === null || premier === null) return null
  const fin = debut + Math.max(1, p.duree) - 1
  const a = Math.max(debut, premier)
  const b = Math.min(fin, premier + fenetre.length - 1)
  return a > b ? null : { colonne: a - premier + 1, etendue: b - a + 1 }
}

/** Part en pourcentage entier (« 42 % ») : le serveur donne une fraction. */
export const pourcentEntier = (part: number): number => Math.round(part * 100)
