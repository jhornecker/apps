/**
 * Enjeux en OKR (`GET /enjeux/arbre`, maquette 08) : forme que le front lit. Deux niveaux : enjeux stratégiques (3 à 4 au maximum) et
 * enjeux opérationnels qui portent les résultats clés. Le serveur calcule codes d'affichage, valeurs « calculées par Cadre », progression
 * et alertes ; le front ne fait que formater les valeurs (nombre + unité).
 */
import type { ModeMesure, UniteResultat, CalculApi, ResultatCleApi, EnjeuOperationnelApi, ArbreEnjeuxApi } from '../api/enjeux.types'

export type { ModeMesure, UniteResultat, CalculApi, ResultatCleApi, AlerteEnjeu, EnjeuOperationnelApi, EnjeuStrategiqueApi, ArbreEnjeuxApi } from '../api/enjeux.types'
export const MODES_MESURE: readonly ModeMesure[] = ['calcule', 'saisi', 'jalon']
export const UNITES_RESULTAT: readonly UniteResultat[] = ['pourcentage', 'nombre', 'euros', 'heures', 'jours', 'minutes']
export const CODES_CALCUL: readonly CalculApi['code'][] = ['part_applications_etiquette', 'part_applications_hors_support', 'part_applications_conformes']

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
    case 'jours': return `${nombre.format(valeur)}${NBSP}j`
    case 'minutes': return `${nombre.format(valeur)}${NBSP}min`
    default: return nombre.format(valeur)
  }
}
/** `3 / 4` pour un jalon, sinon la valeur avec son unité ; nul : `null` (à mesurer). */
export const valeurActuelle = (r: Pick<ResultatCleApi, 'mode' | 'unite' | 'actuel' | 'cible'>): string | null =>
  r.actuel === null ? null : r.mode === 'jalon' ? `${nombre.format(r.actuel)}${NBSP}/${NBSP}${r.cible === null ? '?' : nombre.format(r.cible)}` : formaterValeur(r.actuel, r.unite)
/** Pourquoi un résultat clé est « À mesurer » (clé de libellé), ou `null` s'il est mesuré. Aucune progression globale n'est calculée (décision H4). */
export const raisonAMesurer = (r: Pick<ResultatCleApi, 'mode' | 'depart' | 'actuel' | 'cible' | 'progression'>): 'cible' | 'depart' | 'actuel' | 'calcul' | null => {
  if (r.progression !== null) return null
  if (r.cible === null) return 'cible'
  if (r.mode !== 'jalon' && r.depart === null) return 'depart'
  if (r.actuel === null) return r.mode === 'calcule' ? 'calcul' : 'actuel'
  return null
}
export const valeurCibleFormatee = (r: Pick<ResultatCleApi, 'mode' | 'unite' | 'cible'>): string | null =>
  r.cible === null || r.mode === 'jalon' ? null : formaterValeur(r.cible, r.unite)
/** État actuel ou cible d'un gap, repris d'un résultat clé : « Précision du stock magasin : 91 % ». */
export const etatDepuisValeur = (libelle: string, valeur: string): string => `${libelle} : ${valeur}`
