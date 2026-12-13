import { indexTrimestre } from '~/utils/trimestres'
import type { BandeLectureApi } from '~/api/roadmap.types'

/**
 * Écran de la Roadmap en lecture seule (UX-E12-L2) : formes de `GET /roadmap/vues` et aides de présentation (géométrie, teintes). Aucune règle
 * de gestion : le serveur rend les bandes, les barres, les lots, les points et les liens du métro, les lots par équipe.
 */

// --- Roadmap en lecture seule (UX-E12-L2) : forme de `GET /roadmap/vues` -------------------------------------------------------

export type { SituationRoadmapApi, LotRoadmapApi, LigneRoadmapApi, BandeLectureApi, ADaterApi, NoeudMetroApi, LienMetroApi, MetroRoadmapApi, CelluleChargeApi, LigneEquipeRoadmapApi, GroupeCapaciteApi, CapacitaireApi, LectureRoadmapApi } from '~/api/roadmap.types'

export const VUES_ROADMAP = ['simple', 'detaillee', 'dependances', 'capacitaire'] as const
export type VueRoadmapEcran = (typeof VUES_ROADMAP)[number]
/** Le Capacitaire est toujours offert : sans Capacité ni Budget il ne montre que les lots par équipe. Une vue inconnue se lit comme Simple. */
export const estVueRoadmap = (v: unknown): v is VueRoadmapEcran => typeof v === 'string' && (VUES_ROADMAP as readonly string[]).includes(v)

// --- Géométrie ---------------------------------------------------------------------------------------------------------------

export const NB_TEINTES_PORTEFEUILLE = 6
/** Teinte (1 à 6) d'un portefeuille d'après son rang parmi ceux de la roadmap ; 0 : inconnu. Variables `--portefeuille-N` du thème. */
export const teintePortefeuille = (portefeuilles: readonly string[], code: string): number => {
  const rang = portefeuilles.indexOf(code)
  return rang < 0 ? 0 : (rang % NB_TEINTES_PORTEFEUILLE) + 1
}

/** Rangées (1 à n) de la zone pour chaque bande : la première rangée d'une bande et son nombre de rangées (au moins 1). */
export const rangeesDesBandes = (lignes: readonly number[]): readonly { debut: number; nombre: number }[] => {
  let courant = 1
  return lignes.map((l) => {
    const nombre = Math.max(1, l)
    const r = { debut: courant, nombre }
    courant += nombre
    return r
  })
}

/** Teinte (1 à 6) servie pour chaque portefeuille des lignes : `teinte` est le rang dans l'ordre de la page, déjà calculé par le serveur. */
export const teintesDesBandes = (bandes: readonly BandeLectureApi[]): Readonly<Record<string, number>> =>
  Object.fromEntries(bandes.flatMap((b) => b.lignes.flatMap((l) => (l.portefeuille === null ? [] : [[l.portefeuille, l.teinte] as const]))))

// --- Plan de métro (SVG, unités du dessin de la maquette) -------------------------------------------------------------------

export const METRO_X0 = 150
export const METRO_PAS = 88
export const METRO_LARGEUR = 860
export const METRO_Y0 = 80
export const METRO_ECART_LIGNES = 90
const DECALAGES_RANG = [-14, 14, -36, 36] as const
export const abscisseMetro = (fenetre: readonly string[], trimestre: string): number => METRO_X0 + (indexTrimestre(trimestre) - indexTrimestre(fenetre[0] ?? trimestre)) * METRO_PAS
export const ordonneeLigneMetro = (bande: number): number => METRO_Y0 + bande * METRO_ECART_LIGNES
export const hauteurMetro = (nbBandes: number): number => ordonneeLigneMetro(Math.max(nbBandes, 1) - 1) + 60
/** Décalage vertical d'un point d'après son rang dans le trimestre (le serveur donne le rang ; ici seulement l'écart dessiné). */
export const decalageRang = (rang: number): number => DECALAGES_RANG[rang % DECALAGES_RANG.length] ?? 0
/** Courbe de la flèche d'un lien : de `fournit` vers `attend`. */
export const courbeLien = (x1: number, y1: number, x2: number, y2: number): string => `M${String(x1)} ${String(y1)} C${String(x1 + 40)} ${String(y1)} ${String(x2 - 40)} ${String(y2)} ${String(x2)} ${String(y2)}`
