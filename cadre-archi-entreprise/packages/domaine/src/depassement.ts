import { SousEnveloppe } from './budget.ts'
import type { ParametragePlanning } from './planning.ts'

// « Je dépasse » (UX-E40, W8) : un porteur ajuste le budget de ses lots après l'accord. Sous le seuil l'ajustement est direct, sinon il passe en comité.
// Règle du porteur (18 déc.) : un seul seuil réglé (k€ OU %) = celui-là ; les deux réglés = direct seulement si l'écart respecte LES DEUX (le plus défavorable).
// Rien n'est réglé : 10 % du coût accordé. L'écart se mesure toujours au coût accordé, jamais à l'ajustement précédent : des petits pas cumulés ne contournent pas le seuil.

export const SEUIL_DEPASSEMENT_PCT_PAR_DEFAUT = 10

export type SeuilsDepassement = { readonly keur: number | null; readonly pct: number | null }

/** Seuils effectifs d'un paramétrage : ceux du fichier, à défaut 10 %. */
export const seuilsDepassement = (p: Pick<ParametragePlanning, 'seuil_depassement_keur' | 'seuil_depassement_pct'> | null | undefined): SeuilsDepassement => {
  const keur = p?.seuil_depassement_keur ?? null
  const pct = p?.seuil_depassement_pct ?? null
  return keur === null && pct === null ? { keur: null, pct: SEUIL_DEPASSEMENT_PCT_PAR_DEFAUT } : { keur, pct }
}

export type DecisionDepassement = {
  /** Écart signé en euros : nouveau coût moins coût accordé. */
  readonly ecart: number
  readonly direct: boolean
  /** Plafond d'écart direct en euros, par seuil réglé (`null` : seuil non réglé). */
  readonly plafondKeur: number | null
  readonly plafondPct: number | null
  /** Seuil qui fait basculer en comité (le plus défavorable des deux), `null` si l'ajustement est direct. */
  readonly bloquant: 'keur' | 'pct' | 'les_deux' | null
}

/** Décide d'un ajustement : une baisse ou un écart nul est toujours direct ; une hausse doit respecter chaque seuil réglé. Sans coût accordé (`accorde` ≤ 0), le seuil en % ne laisse rien passer. */
export const evaluerDepassement = (accorde: number, nouveau: number, seuils: SeuilsDepassement): DecisionDepassement => {
  const ecart = nouveau - accorde
  const plafondKeur = seuils.keur === null ? null : seuils.keur * 1000
  const plafondPct = seuils.pct === null ? null : Math.max(0, (accorde * seuils.pct) / 100)
  const horsKeur = plafondKeur !== null && ecart > plafondKeur
  const horsPct = plafondPct !== null && ecart > plafondPct
  const bloquant = horsKeur && horsPct ? 'les_deux' : horsKeur ? 'keur' : horsPct ? 'pct' : null
  return { ecart, direct: ecart <= 0 || bloquant === null, plafondKeur, plafondPct, bloquant: ecart <= 0 ? null : bloquant }
}

export type AjustementLot = { readonly lot: string; /** Variation en euros : hausse positive, baisse négative. */ readonly delta: number }

/**
 * Applique des variations de budget par lot aux sous-enveloppes (RG-BUD-01 : le budget d'un lot est la somme de ses lignes). Hausse : sur la plus grosse ligne interne du lot
 * (à défaut, la plus grosse), ou sur une ligne neuve si le lot n'en a pas. Baisse : prélevée des plus grosses lignes vers les plus petites, sans passer sous zéro.
 * Retourne `null` si une baisse dépasse le budget du lot (`baisse_superieure_au_budget`) ou si un lot est inconnu.
 */
export const appliquerAjustements = (sous: readonly SousEnveloppe[], lotsConnus: ReadonlySet<string>, ajustements: readonly AjustementLot[]): SousEnveloppe[] | { readonly erreur: string; readonly lot: string } => {
  let lignes = [...sous]
  for (const a of ajustements) {
    if (!lotsConnus.has(a.lot)) return { erreur: 'lot_inconnu', lot: a.lot }
    if (a.delta === 0) continue
    const idx = lignes.flatMap((s, k) => (s.lot === a.lot && s.rallonge === undefined ? [k] : [])).toSorted((x, y) => (lignes[y]?.montant ?? 0) - (lignes[x]?.montant ?? 0))
    if (a.delta > 0) {
      const cible = idx.find((k) => lignes[k]?.source === 'interne') ?? idx[0]
      if (cible === undefined) lignes = [...lignes, SousEnveloppe.parse({ montant: a.delta, lot: a.lot })]
      else lignes = lignes.map((s, k) => (k === cible ? { ...s, montant: s.montant + a.delta } : s))
      continue
    }
    let reste = -a.delta
    if (reste > idx.reduce((t, k) => t + (lignes[k]?.montant ?? 0), 0)) return { erreur: 'baisse_superieure_au_budget', lot: a.lot }
    for (const k of idx) {
      const prise = Math.min(reste, lignes[k]?.montant ?? 0)
      reste -= prise
      lignes = lignes.map((s, j) => (j === k ? { ...s, montant: s.montant - prise } : s))
    }
    lignes = lignes.filter((s) => s.montant > 0 || s.lot !== a.lot)
  }
  return lignes
}
