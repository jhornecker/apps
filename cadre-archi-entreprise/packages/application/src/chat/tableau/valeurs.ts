import { trimestreDeDate, type ChampSaisie, type FamilleListe, type FormatDate, type UniteMontant, type ValeurNormalisee } from '@cadre/domaine'
import type { Cellule } from '../../ports/import.ts'
import { comparable } from '../modification/comparable.ts'
import { lireTrimestre, normaliserValeur } from '../modification/normaliser.ts'
import { nombreDepuisTexte, texteDe } from './texte.ts'

/**
 * Conversion d'**une cellule** vers la valeur normalisée d'un champ (UX-E13-L5, § 5 « Convertir »). Fonction pure : le code est l'arbitre, jamais le modèle. Une cellule douteuse
 * n'est **jamais** devinée : elle devient `illisible` (centimes réels, date impossible, trimestre illisible) ou `inconnue` (une valeur de liste que Cadre ne connaît pas).
 */

export type ContexteConversion = {
  readonly unite: UniteMontant | null
  readonly format: FormatDate | null
  /** Valeurs d'une liste paramétrable (portefeuilles, origines). */
  readonly parametre: readonly { readonly code: string; readonly libelle: string }[]
  /** Statuts du type (le droit de passer à tel statut est contrôlé ensuite par `obstacleSaisie`). */
  readonly statuts: readonly string[]
  /** Sous-enveloppes : nature et source dites par l'en-tête de la colonne. */
  readonly sousEnveloppe?: { readonly nature: 'capex' | 'opex'; readonly source: 'interne' | 'externe'; readonly mode: 'ajouter' | 'remplacer' } | undefined
}

export type Conversion =
  | { readonly genre: 'vide' }
  | { readonly genre: 'ok'; readonly valeur: ValeurNormalisee }
  /** Valeur d'une liste que Cadre ne connaît pas : une question de correspondance (L2) par valeur distincte. */
  | { readonly genre: 'inconnue'; readonly brut: string; readonly famille: FamilleListe }
  | { readonly genre: 'illisible'; readonly brut: string }

const FACTEUR: Readonly<Record<UniteMontant, number>> = { euros: 1, milliers_euros: 1000, millions_euros: 1_000_000 }
const MARQUE = /\d\s*(k|m|md)\s*(?:€|eur|euros)?$|\d\s*(?:€|eur|euros)$/i

/** Le texte porte lui-même son unité (« 500 k », « 1,2 M€ », « 50 000 € ») : elle l'emporte sur l'unité de la colonne. */
export const porteSonUnite = (c: Cellule): boolean => typeof c === 'string' && MARQUE.test(c.trim())

const lireNombre = (c: Cellule): number | undefined => (typeof c === 'number' ? c : typeof c === 'string' ? nombreDepuisTexte(c.trim()) : undefined)

/** Euros entiers d'une cellule : nombre × unité ; bruit flottant inférieur à 0,005 € arrondi ; des centimes réels (au-delà) sont illisibles ; jamais de montant négatif. */
export const lireEuros = (c: Cellule, unite: UniteMontant | null, signe = false): number | undefined => {
  if (typeof c === 'string' && porteSonUnite(c)) {
    const t = c.trim().toLowerCase().replaceAll(/[\s\u00a0\u202f]/g, '').replace(/(?:€|eur|euros)$/, '')
    const m = /^(-?\d+(?:[.,]\d+)?)(k|md|m)?$/.exec(t)
    if (m === null) return undefined
    const n = Number((m[1] ?? '').replace(',', '.'))
    const facteur = m[2] === 'k' ? 1000 : m[2] === 'm' ? 1_000_000 : m[2] === 'md' ? 1_000_000_000 : FACTEUR[unite ?? 'euros']
    return arrondirEuros(n * facteur, signe)
  }
  const n = lireNombre(c)
  return n === undefined ? undefined : arrondirEuros(n * FACTEUR[unite ?? 'euros'], signe)
}

const arrondirEuros = (v: number, signe: boolean): number | undefined => {
  const r = Math.round(v)
  if (!Number.isFinite(v) || Math.abs(v - r) >= 0.005) return undefined
  return signe || r >= 0 ? r : undefined
}

const SEPARATEUR_DATE = /[/.-]/

/** Date `AAAA-MM-JJ` d'une cellule (déjà ISO, ou texte `jj/mm/aaaa` lu selon le format décidé) ; `undefined` si impossible ou non décidé. */
export const lireDateCellule = (c: Cellule, format: FormatDate | null): string | undefined => {
  const t = texteDe(c)
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t)
  const [a, m, j] = iso !== null
    ? [iso[1], iso[2], iso[3]]
    : (() => {
      const p = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
      if (p === null || !SEPARATEUR_DATE.test(t)) return [undefined, undefined, undefined]
      const [x, y] = [p[1] ?? '', p[2] ?? '']
      // Le jour supérieur à 12 tranche tout seul ; sinon seul le format décidé (en-tête, cellules ou réponse) permet de lire.
      const jourPremier = Number(x) > 12 ? true : Number(y) > 12 ? false : format === 'jour_mois' ? true : format === 'mois_jour' ? false : undefined
      if (jourPremier === undefined) return [undefined, undefined, undefined]
      return jourPremier ? [p[3], y.padStart(2, '0'), x.padStart(2, '0')] : [p[3], x.padStart(2, '0'), y.padStart(2, '0')]
    })()
  if (a === undefined || m === undefined || j === undefined) return undefined
  const d = new Date(`${a}-${m}-${j}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== `${a}-${m}-${j}` ? undefined : `${a}-${m}-${j}`
}


const illisible = (c: Cellule): Conversion => ({ genre: 'illisible', brut: texteDe(c).slice(0, 120) })

/** Une date (cellule date d'Excel, ou texte `jj/mm/aaaa`) devient le trimestre qui la contient ; sinon le texte est lu comme un trimestre. */
const convertirTrimestre = (cellule: Cellule, t: string, ctx: ContexteConversion, illisibleDe: (c: Cellule) => Conversion): Conversion => {
  if (/^\d{4}-\d{2}-\d{2}/.test(t) || /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(t)) {
    const d = lireDateCellule(cellule, ctx.format)
    return d === undefined ? illisibleDe(cellule) : { genre: 'ok', valeur: trimestreDeDate(d) }
  }
  const q = lireTrimestre(t)
  return q.ok ? { genre: 'ok', valeur: q.valeur } : illisibleDe(cellule)
}

/** Un montant de sous-enveloppe : une seule ligne, de la nature et de la source décidées (sans elles, la cellule est illisible). */
const convertirSousEnveloppes = (cellule: Cellule, ctx: ContexteConversion): Conversion => {
  const e = lireEuros(cellule, ctx.unite)
  if (e === undefined || ctx.sousEnveloppe === undefined) return illisible(cellule)
  return { genre: 'ok', valeur: { mode: ctx.sousEnveloppe.mode, lignes: [{ montant: e, nature: ctx.sousEnveloppe.nature, source: ctx.sousEnveloppe.source, libelle: null }] } }
}

/** Sans une unité décidée, un nombre n'est pas converti : le code ne devine pas (la colonne est alors `incertaine`, une question la règle avant). */
export const convertirCellule = (champ: ChampSaisie, cellule: Cellule, ctx: ContexteConversion): Conversion => {
  const t = texteDe(cellule)
  if (t === '') return { genre: 'vide' }
  const options = { valeursParametre: ctx.parametre, valeursStatut: ctx.statuts }
  const via = (brut: Parameters<typeof normaliserValeur>[1]): Conversion => {
    const n = normaliserValeur(champ, brut, options)
    if (n.ok) return { genre: 'ok', valeur: n.valeur.valeur }
    if (n.erreur.code === 'valeur_inconnue' && n.erreur.famille !== null) return { genre: 'inconnue', brut: t.slice(0, 200), famille: n.erreur.famille }
    return illisible(cellule)
  }
  switch (champ.genre) {
    case 'texte':
    case 'texte_long':
      return via(t)
    case 'code':
    case 'code_parametre':
    case 'statut':
      return via(typeof cellule === 'number' ? String(cellule) : t)
    case 'nombre':
    case 'note_valeur':
    case 'note_taille': {
      const n = lireNombre(cellule)
      return n === undefined ? illisible(cellule) : via(n)
    }
    case 'montant': {
      const e = lireEuros(cellule, ctx.unite)
      return e === undefined ? illisible(cellule) : via(e)
    }
    case 'run': {
      const e = lireEuros(cellule, ctx.unite, true)
      return e === undefined ? illisible(cellule) : via({ annuel: e })
    }
    case 'sous_enveloppes': return convertirSousEnveloppes(cellule, ctx)
    case 'trimestre': return convertirTrimestre(cellule, t, ctx, illisible)
    case 'date': {
      const d = lireDateCellule(cellule, ctx.format)
      return d === undefined ? illisible(cellule) : { genre: 'ok', valeur: d }
    }
    case 'liste_textes':
      return via(t)
    // Une cellule seule ne porte ni une répartition par trimestre ni des pourcentages par fonction : le LLM les lit dans le tableau (lire_tableau).
    case 'pourcentages':
    case 'repartition':
    case 'lots':
      return illisible(cellule)
    case 'reference':
      return illisible(cellule)
  }
}

/** Le même texte lu deux fois donne la même clé : sert à compter les valeurs distinctes d'une colonne. */
export const cleValeur = (c: Cellule): string => comparable(texteDe(c))
