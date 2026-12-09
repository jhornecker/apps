/**
 * Enjeux en OKR (`GET /enjeux/arbre`, maquette 08) : forme que le front lit. Deux niveaux : enjeux stratégiques (3 à 4 au maximum) et
 * enjeux opérationnels qui portent les résultats clés. Aucun calcul métier ici : le serveur range, compte les gaps et donne les statuts.
 */
export type ModeMesure = 'calcule' | 'saisi' | 'jalon'
export const MODES_MESURE: readonly ModeMesure[] = ['calcule', 'saisi', 'jalon']
export type ResultatCleApi = { id: string; libelle: string; actuel: string; cible: string; progression: number; mode: ModeMesure }
export type EnjeuOperationnelApi = {
  code: string
  id: string
  titre: string
  porteur: string | null
  horizon: number | null
  statut: string
  nbGaps: number
  resultatsCles: ResultatCleApi[]
}
export type EnjeuStrategiqueApi = { code: string; titre: string; porteur: string; horizon: number; operationnels: EnjeuOperationnelApi[] }
export type ArbreEnjeuxApi = {
  maxStrategiques: number
  strategiques: EnjeuStrategiqueApi[]
  nonRattaches: { id: string; titre: string; statut: string }[]
}

/** Résultat clé à créer (`resultat` absent) ou à modifier, sur un enjeu opérationnel. */
export type CibleResultat = { enjeu: EnjeuOperationnelApi; resultat?: ResultatCleApi }
/** Gap à créer depuis un résultat clé : l'enjeu et le résultat qui pré-remplissent le panneau. */
/** `resultat` absent : gap créé depuis l'enjeu seul, l'état actuel et l'état cible se saisissent. */
export type OrigineGap = { enjeu: EnjeuOperationnelApi; resultat?: ResultatCleApi; horizon: number | null }

export const nbOperationnels = (a: ArbreEnjeuxApi): number => a.strategiques.reduce((n, s) => n + s.operationnels.length, 0)
export const nbAValider = (a: ArbreEnjeuxApi): number => a.strategiques.reduce((n, s) => n + s.operationnels.filter((o) => o.statut === 'propose').length, 0)
/** Largeur de la barre de progression, bornée à 0–100 (l'API peut donner une valeur hors plage). */
export const largeurProgression = (p: number): number => Math.min(100, Math.max(0, Math.round(p)))
/** État actuel ou cible d'un gap, repris d'un résultat clé : « Précision du stock magasin : 91 % ». */
export const etatDepuisValeur = (libelle: string, valeur: string): string => `${libelle} : ${valeur}`
/** La cible peut s'écrire « 85 % → 97 % » (départ → cible) : seul le dernier terme est la cible, sans le mot « cible ». */
export const valeurCible = (cible: string): string => {
  const dernier = cible.split('→').pop()?.trim() ?? cible
  return dernier.replace(/^cible\s+/i, '')
}
