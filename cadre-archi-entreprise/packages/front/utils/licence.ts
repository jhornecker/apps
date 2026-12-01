import type { CouleurStatut } from '~/utils/statuts'

/** Contrat de `GET /licence` (voir `VueLicence` côté API) : le front n'importe jamais le domaine. Aucun champ ne désigne une personne. */
export type AlerteLicenceApi = { code: string; gravite: 'information' | 'avertissement'; valeur?: number; seuil?: number }
export type PointHistoriqueApi = { mois: string; jour: string; nombre: number; palier: number; encours: boolean }
export type VueLicenceApi = {
  jour: string
  fenetreJours: number
  depuis: string
  courant: number
  palier: { rang: number; min: number; plafond: number | null; horsPaliers: boolean }
  paliers: readonly number[]
  historique: readonly PointHistoriqueApi[]
  alertes: readonly AlerteLicenceApi[]
  objetsExamines: number
  objetsIllisibles: number
}

export const couleurGraviteLicence = (g: AlerteLicenceApi['gravite']): CouleurStatut => (g === 'avertissement' ? 'attente' : 'brouillon')

/** Hauteur d'une barre de l'historique, en pourcentage du maximum (au moins 2 % quand le nombre n'est pas nul : une barre reste visible). */
export const hauteurBarre = (nombre: number, maximum: number): number => (maximum <= 0 || nombre <= 0 ? 0 : Math.max(2, Math.round((nombre / maximum) * 100)))

/** Bornes d'un palier pour l'affichage : `[min, plafond]`, plafond nul au-delà du dernier palier. */
export const bornesPaliers = (paliers: readonly number[]): readonly { rang: number; min: number; plafond: number | null }[] => [
  ...paliers.map((plafond, i) => ({ rang: i + 1, min: i === 0 ? 0 : (paliers[i - 1] ?? 0) + 1, plafond })),
  { rang: paliers.length + 1, min: (paliers.at(-1) ?? 0) + 1, plafond: null },
]
