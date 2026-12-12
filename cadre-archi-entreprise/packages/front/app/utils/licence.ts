export type { AlerteLicenceApi, PointHistoriqueApi, VueLicenceApi } from '~/api/parametrage.types'

/** Hauteur d'une barre de l'historique, en pourcentage du maximum (au moins 2 % quand le nombre n'est pas nul : une barre reste visible). */
export const hauteurBarre = (nombre: number, maximum: number): number => (maximum <= 0 || nombre <= 0 ? 0 : Math.max(2, Math.round((nombre / maximum) * 100)))

/** Bornes d'un palier pour l'affichage : `[min, plafond]`, plafond nul au-delà du dernier palier. */
export const bornesPaliers = (paliers: readonly number[]): readonly { rang: number; min: number; plafond: number | null }[] => [
  ...paliers.map((plafond, i) => ({ rang: i + 1, min: i === 0 ? 0 : (paliers[i - 1] ?? 0) + 1, plafond })),
  { rang: paliers.length + 1, min: (paliers.at(-1) ?? 0) + 1, plafond: null },
]
