/**
 * Enjeux en OKR (`GET /enjeux/arbre`, maquette 08) : forme que le front lit. Deux niveaux : enjeux stratégiques (3 à 4 au maximum) et
 * enjeux opérationnels qui portent les résultats clés. Le serveur calcule codes d'affichage, valeurs « calculées par Cadre », progression
 * et alertes ; le front ne fait que formater les valeurs (nombre + unité).
 */
import type { NomsApi, PersonneApi } from './personnes'

export type ModeMesure = 'calcule' | 'saisi' | 'jalon'
export const MODES_MESURE: readonly ModeMesure[] = ['calcule', 'saisi', 'jalon']
export type UniteResultat = 'pourcentage' | 'nombre' | 'euros' | 'heures' | 'minutes'
export const UNITES_RESULTAT: readonly UniteResultat[] = ['pourcentage', 'nombre', 'euros', 'heures', 'minutes']
export type CalculApi =
  | { code: 'part_applications_etiquette'; etiquette: string }
  | { code: 'part_applications_hors_support'; critiques: boolean }
  | { code: 'part_applications_conformes'; regle: string }
export const CODES_CALCUL: readonly CalculApi['code'][] = ['part_applications_etiquette', 'part_applications_hors_support', 'part_applications_conformes']
export type ResultatCleApi = {
  id: string
  code: string
  libelle: string
  mode: ModeMesure
  unite: UniteResultat
  depart: number | null
  actuel: number | null
  cible: number | null
  echeance: string | null
  calcul: CalculApi | null
  /** Pourcentage entier de 0 à 100, ou nul : « à mesurer ». */
  progression: number | null
  misAJourLe: string | null
}
export type AlerteEnjeu = 'non_rattache' | 'sans_resultat_cle' | 'resultat_sans_valeur' | 'sans_gap'
export type EnjeuOperationnelApi = {
  code: string
  id: string
  titre: string
  porteur: PersonneApi | null
  horizon: number | null
  statut: string
  nbGaps: number
  resultatsCles: ResultatCleApi[]
  alertes: AlerteEnjeu[]
}
export type EnjeuStrategiqueApi = { code: string; id: string; titre: string; porteur: PersonneApi | null; horizon: number | null; statut: string; operationnels: EnjeuOperationnelApi[] }
export type ArbreEnjeuxApi = {
  maxStrategiques: number
  strategiques: EnjeuStrategiqueApi[]
  nonRattaches: { id: string; titre: string; statut: string }[]
  /** Noms d'annuaire des porteurs désignés par l'annuaire. */
  noms?: NomsApi
}

/** Résultat clé à créer (`resultat` absent) ou à modifier, sur un enjeu opérationnel. */
export type CibleResultat = { enjeu: EnjeuOperationnelApi; resultat?: ResultatCleApi }
/** `resultat` absent : gap créé depuis l'enjeu seul, l'état actuel et l'état cible se saisissent. */
export type OrigineGap = { enjeu: EnjeuOperationnelApi; resultat?: ResultatCleApi; horizon: number | null }

export const nbOperationnels = (a: ArbreEnjeuxApi): number => a.strategiques.reduce((n, s) => n + s.operationnels.length, 0)
export const nbAValider = (a: ArbreEnjeuxApi): number => a.strategiques.reduce((n, s) => n + s.operationnels.filter((o) => o.statut === 'propose').length, 0)
/** Largeur de la barre de progression, bornée à 0–100 (nulle : barre vide). */
export const largeurProgression = (p: number | null): number => (p === null ? 0 : Math.min(100, Math.max(0, Math.round(p))))

const NBSP = String.fromCharCode(160)
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
/** Valeur d'un résultat clé avec son unité (le nombre vient du serveur, jamais d'un texte). */
export const formaterValeur = (valeur: number, unite: UniteResultat): string => {
  switch (unite) {
    case 'pourcentage': return `${nombre.format(valeur)}${NBSP}%`
    case 'euros': return euros.format(valeur)
    case 'heures': return `${nombre.format(valeur)}${NBSP}h`
    case 'minutes': return `${nombre.format(valeur)}${NBSP}min`
    default: return nombre.format(valeur)
  }
}
/** `3 / 4` pour un jalon, sinon la valeur avec son unité ; nul : `null` (à mesurer). */
export const valeurActuelle = (r: Pick<ResultatCleApi, 'mode' | 'unite' | 'actuel' | 'cible'>): string | null =>
  r.actuel === null ? null : r.mode === 'jalon' ? `${nombre.format(r.actuel)}${NBSP}/${NBSP}${r.cible === null ? '?' : nombre.format(r.cible)}` : formaterValeur(r.actuel, r.unite)
export const valeurCibleFormatee = (r: Pick<ResultatCleApi, 'mode' | 'unite' | 'cible'>): string | null =>
  r.cible === null || r.mode === 'jalon' ? null : formaterValeur(r.cible, r.unite)
/** État actuel ou cible d'un gap, repris d'un résultat clé : « Précision du stock magasin : 91 % ». */
export const etatDepuisValeur = (libelle: string, valeur: string): string => `${libelle} : ${valeur}`
