import { indexDe, trimestreDe, type Trimestre } from './consolidation.ts'
import type { DateIso } from './temps.ts'

/** Fenêtre de lecture de la Roadmap : 24 mois, soit 8 trimestres, de janvier de l'année de départ à décembre de l'année suivante. */
export const NB_TRIMESTRES_FENETRE = 8

export type Fenetre = { readonly annee: number; readonly trimestres: readonly Trimestre[] }

/** Fenêtre de 24 mois à partir de janvier de `annee`. */
export const fenetreDe = (annee: number): Fenetre => ({
  annee,
  trimestres: Array.from({ length: NB_TRIMESTRES_FENETRE }, (_, i) => trimestreDe(annee * 4 + i)),
})

/** Année de départ par défaut : celle du premier trimestre placé, à défaut l'année du jour. */
export const anneeDeDepart = (debuts: readonly Trimestre[], aujourdhui: DateIso): number => {
  const premier = debuts.map(indexDe).sort((a, b) => a - b)[0]
  return premier === undefined ? Number(aujourdhui.slice(0, 4)) : Math.floor(premier / 4)
}
