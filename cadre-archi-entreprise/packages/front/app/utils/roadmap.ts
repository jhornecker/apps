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

/** Emplacements verticaux essayés pour l'étiquette d'un point (au-dessus, en dessous, puis plus loin) et gabarit d'une étiquette. */
const DECALAGES_ETIQUETTE = [-8, 16, -22, 30] as const
const LARGEUR_CARACTERE = 5.6
const HAUTEUR_ETIQUETTE = 13

/**
 * Place l'étiquette de chaque point sans qu'elle en recouvre une autre : de gauche à droite, le premier emplacement dont le rectangle (à droite du point) ne coupe
 * aucun rectangle déjà posé. Si tous se recoupent, l'emplacement le moins chargé est gardé. Pur et déterministe : les points gardent leur ordre d'entrée.
 */
export const placerEtiquettes = (points: readonly { readonly x: number; readonly y: number; readonly longueur: number }[]): readonly number[] => {
  type Rect = { x0: number; x1: number; y0: number; y1: number }
  const poses: Rect[] = []
  const recoupe = (a: Rect, b: Rect): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  const resultat = new Array<number>(points.length).fill(DECALAGES_ETIQUETTE[0])
  const ordre = points.map((p, i) => ({ p, i })).toSorted((a, b) => a.p.x - b.p.x || a.p.y - b.p.y || a.i - b.i)
  for (const { p, i } of ordre) {
    const candidats = DECALAGES_ETIQUETTE.map((d) => ({ d, r: { x0: p.x + 10, x1: p.x + 10 + p.longueur * LARGEUR_CARACTERE, y0: p.y + d - HAUTEUR_ETIQUETTE + 3, y1: p.y + d + 3 } }))
    const libre = candidats.find((c) => poses.every((r) => !recoupe(c.r, r)))
    const choisi = libre ?? candidats.toSorted((a, b) => poses.filter((r) => recoupe(a.r, r)).length - poses.filter((r) => recoupe(b.r, r)).length)[0] ?? candidats[0]
    if (choisi === undefined) continue
    poses.push(choisi.r)
    resultat[i] = choisi.d
  }
  return resultat
}
