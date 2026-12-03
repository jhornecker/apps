/**
 * Paramétrage du budget (UX-E03-F01), tel que `GET /budget/parametrage` le rend. Le serveur valide tout (mois, doublons, seuils,
 * revex seulement en global) ; ce module ne fait que passer de l'API à des champs de saisie (texte) et inversement.
 */
export type DebutExerciceApi = 1 | 4 | 7 | 10
export type EnveloppeApi = { exercice: number; capex: number | null; opex: number | null }
export type EnveloppeGlobaleApi = EnveloppeApi & { revex: number | null }
export type ParametrageBudgetApi = {
  budget: { debutExerciceMois: DebutExerciceApi; coutJourSquad: number; coefficientProjet: number; enveloppesGlobales: readonly EnveloppeGlobaleApi[]; seuilAllongerTrimestres: number; seuilStafferTrimestres: number }
  portefeuilles: readonly { code: string; libelle: string; coutJourSquad: number | null; enveloppes: readonly EnveloppeApi[] }[]
  erreur: string | null
}

/** Mois de début proposés : un exercice commence au premier mois d'un trimestre civil (les placements sont au trimestre). */
export const DEBUTS_EXERCICE: readonly DebutExerciceApi[] = [1, 4, 7, 10]

export type LigneSaisie = { exercice: string; capex: string; opex: string; revex: string }
export type SaisiePortefeuille = { code: string; libelle: string; coutJourSquad: string; enveloppes: LigneSaisie[] }
export type SaisieBudget = { debut: string; coutJourSquad: string; coefficientProjet: string; seuilAllonger: string; seuilStaffer: string; globales: LigneSaisie[]; portefeuilles: SaisiePortefeuille[] }

const texte = (v: number | null): string => (v === null ? '' : String(v))
const ligne = (e: { exercice: number; capex: number | null; opex: number | null; revex?: number | null }): LigneSaisie => ({ exercice: String(e.exercice), capex: texte(e.capex), opex: texte(e.opex), revex: texte(e.revex ?? null) })

export const ligneVide = (): LigneSaisie => ({ exercice: '', capex: '', opex: '', revex: '' })

export const saisieDepuis = (d: ParametrageBudgetApi): SaisieBudget => ({
  debut: String(d.budget.debutExerciceMois),
  coutJourSquad: String(d.budget.coutJourSquad),
  coefficientProjet: String(d.budget.coefficientProjet).replace('.', ','),
  seuilAllonger: String(d.budget.seuilAllongerTrimestres),
  seuilStaffer: String(d.budget.seuilStafferTrimestres),
  globales: d.budget.enveloppesGlobales.map(ligne),
  portefeuilles: d.portefeuilles.map((p) => ({ code: p.code, libelle: p.libelle, coutJourSquad: texte(p.coutJourSquad), enveloppes: p.enveloppes.map(ligne) })),
})

/** Entier positif ou nul saisi (espaces tolérés) ; `null` si vide ; `undefined` si invalide. */
const entier = (v: string): number | null | undefined => {
  const s = v.replaceAll(/\s/g, '')
  if (s === '') return null
  return /^\d{1,13}$/.test(s) ? Number(s) : undefined
}

export type CorpsBudget = {
  budget: { debutExerciceMois: number; coutJourSquad: number; coefficientProjet: number; enveloppesGlobales: { exercice: number; capex: number | null; opex: number | null; revex: number | null }[]; seuilAllongerTrimestres: number; seuilStafferTrimestres: number }
  portefeuilles: { code: string; coutJourSquad: number | null; enveloppes: { exercice: number; capex: number | null; opex: number | null }[] }[]
}

/** Corps de la commande, ou les champs invalides (chemin) : le serveur revalide dans tous les cas. */
export const corpsDepuis = (s: SaisieBudget): { corps: CorpsBudget; erreurs: readonly [] } | { corps: null; erreurs: readonly string[] } => {
  const erreurs: string[] = []
  const requis = (v: string, chemin: string): number => {
    const n = entier(v)
    if (n === null || n === undefined) {
      erreurs.push(chemin)
      return 0
    }
    return n
  }
  const decimal = (v: string, chemin: string): number => {
    const n = Number(v.replaceAll(/\s/g, '').replace(',', '.'))
    if (v.trim() === '' || !Number.isFinite(n)) {
      erreurs.push(chemin)
      return 0
    }
    return n
  }
  const optionnel = (v: string, chemin: string): number | null => {
    const n = entier(v)
    if (n === undefined) erreurs.push(chemin)
    return n ?? null
  }
  const lignes = (liste: readonly LigneSaisie[], prefixe: string) =>
    liste
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => [l.exercice, l.capex, l.opex, l.revex].some((v) => v.trim() !== ''))
      .map(({ l, i }) => ({
        exercice: requis(l.exercice, `${prefixe}.${String(i)}.exercice`),
        capex: optionnel(l.capex, `${prefixe}.${String(i)}.capex`),
        opex: optionnel(l.opex, `${prefixe}.${String(i)}.opex`),
        revex: optionnel(l.revex, `${prefixe}.${String(i)}.revex`),
      }))
  const budget = {
    debutExerciceMois: requis(s.debut, 'debut'),
    coutJourSquad: requis(s.coutJourSquad, 'coutJourSquad'),
    coefficientProjet: decimal(s.coefficientProjet, 'coefficientProjet'),
    enveloppesGlobales: lignes(s.globales, 'globales'),
    seuilAllongerTrimestres: requis(s.seuilAllonger, 'seuilAllonger'),
    seuilStafferTrimestres: requis(s.seuilStaffer, 'seuilStaffer'),
  }
  const portefeuilles = s.portefeuilles.map((p, k) => ({
    code: p.code,
    coutJourSquad: optionnel(p.coutJourSquad, `portefeuilles.${String(k)}.coutJourSquad`),
    // Le revex n'existe qu'au niveau global : il n'est jamais envoyé pour un portefeuille.
    enveloppes: lignes(p.enveloppes, `portefeuilles.${String(k)}.enveloppes`).map(({ exercice, capex, opex }) => ({ exercice, capex, opex })),
  }))
  return erreurs.length > 0 ? { corps: null, erreurs } : { corps: { budget, portefeuilles }, erreurs: [] }
}

/** Premier mois et dernier mois (1 à 12) de l'exercice qui commence l'année `annee` au mois `debut`, avec l'année civile de la fin. */
export const periodeExercice = (debut: number, annee: number): { debut: number; fin: number; anneeFin: number } => ({
  debut, fin: ((debut + 10) % 12) + 1, anneeFin: debut === 1 ? annee : annee + 1,
})

const NBSP = ' '

/**
 * Montant court à virgule, seule copie côté front : « 420 k€ » sous un million, « 1,3 M€ » au-delà ; un zéro s'écrit « 0 k€ ». Même règle
 * d'arrondi que `formaterMontant` du domaine (le front n'importe pas le domaine ; un test la fige) : k€ à l'unité, M€ à une décimale ;
 * seul l'euro porte son symbole, une autre devise garde son code.
 */
export const formaterMontant = (valeur: number, devise = 'EUR', langue = 'fr'): string => {
  const unite = devise === 'EUR' ? '€' : devise
  const absolu = Math.abs(valeur)
  const ko = Math.round(absolu / 1000)
  const signe = valeur < 0 && ko !== 0 ? '−' : ''
  if (ko < 1000) return `${signe}${new Intl.NumberFormat(langue).format(ko)}${NBSP}k${unite}`
  const mo = new Intl.NumberFormat(langue, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(absolu / 100_000) / 10)
  return `${signe}${mo}${NBSP}M${unite}`
}

/** Part en pourcentage entier (« 42 % ») : le serveur donne une fraction (1,13 → 113). */
export const pourcentEntier = (part: number): number => Math.round(part * 100)
