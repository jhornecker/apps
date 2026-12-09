/**
 * Trimestres (`2027-T3`) : le seul module qui sait les lire, les numéroter, les décaler et les lister. Tout est calculé en UTC ou
 * sur la chaîne elle-même, jamais en heure locale : un jour donné tombe dans le même trimestre pour tout le monde.
 */
const FORME = /^(\d{4})-T([1-4])$/

export const estTrimestre = (v: unknown): v is string => typeof v === 'string' && FORME.test(v)

export const lireTrimestre = (t: string): { annee: number; rang: number } | undefined => {
  const m = FORME.exec(t)
  return m === null ? undefined : { annee: Number(m[1]), rang: Number(m[2]) }
}

/** Numéro d'ordre d'un trimestre (année × 4 + rang − 1) : sert aux écarts et aux comparaisons. */
export const indexTrimestre = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
export const trimestreDepuisIndex = (i: number): string => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`
export const decaler = (t: string, n: number): string => trimestreDepuisIndex(indexTrimestre(t) + n)

/** Les morceaux d'un trimestre pour l'affichage : année sur 4 chiffres, rang, année sur 2 chiffres. */
export const partiesTrimestre = (t: string): { annee: string; trimestre: string; an: string } => ({ annee: t.slice(0, 4), trimestre: t.slice(6), an: t.slice(2, 4) })

/** Trimestre (`AAAA-Tn`) d'une date ISO (`AAAA-MM-JJ`) ; `null` si la date est illisible. */
export const trimestreDeDate = (iso: string): string | null => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(iso)
  const mois = Number(m?.[2])
  return m === null || mois < 1 || mois > 12 ? null : `${m[1] ?? ''}-T${String(Math.floor((mois - 1) / 3) + 1)}`
}

/** Trimestre d'un instant, en UTC. */
export const trimestreCourant = (maintenant: Date = new Date()): { annee: number; trimestre: number } => ({ annee: maintenant.getUTCFullYear(), trimestre: Math.floor(maintenant.getUTCMonth() / 3) + 1 })

/** Les quatre trimestres de chacune des années données, dans l'ordre. */
export const trimestresDesAnnees = (annees: readonly number[]): readonly string[] => annees.flatMap((a) => [1, 2, 3, 4].map((q) => `${String(a)}-T${String(q)}`))

/**
 * Trimestres proposés à la saisie : `n` trimestres consécutifs à partir de celui de `depart` (année et trimestre courants), plus
 * `inclure` (valeur déjà saisie, qui reste sélectionnable même hors horizon), sans doublon et triés. Aucune règle métier : c'est une aide
 * de saisie, le serveur valide le format et signale tout dépassement d'horizon.
 */
export const trimestresProposes = (depart: { annee: number; trimestre: number }, n = 12, inclure: readonly string[] = []): readonly string[] => {
  const base = depart.annee * 4 + depart.trimestre - 1
  const liste = Array.from({ length: n }, (_, i) => trimestreDepuisIndex(base + i))
  return [...new Set([...inclure, ...liste])].toSorted((x, y) => Number(x > y) - Number(x < y))
}

/** Fenêtre de `n` trimestres qui commence en janvier de l'année donnée. */
export const fenetreDepuisAnnee = (annee: number, n = 8): readonly string[] => Array.from({ length: n }, (_, i) => trimestreDepuisIndex(annee * 4 + i))
