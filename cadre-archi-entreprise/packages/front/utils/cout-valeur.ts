import { teintePortefeuille } from '~/utils/roadmap'
import type { NotesValeurApi } from '~/utils/valeur'

/**
 * Vue « Coût × valeur » de l'étape Arbitrer (UX-E08-F04, LLD `docs/lld/UX-E08-F04.md`) : contrat de `GET /budget/campagnes/:id/cout-valeur` et géométrie du
 * nuage. Aucune règle : valeur, quadrant, médiane, seuil, effectifs, plein ou creux et options du filtre viennent du serveur ; ici on place des points.
 */

export type QuadrantCoutValeurApi = 'quick_wins' | 'projets_majeurs' | 'petits_gains' | 'a_questionner'
export const QUADRANTS_COUT_VALEUR: readonly QuadrantCoutValeurApi[] = ['quick_wins', 'projets_majeurs', 'petits_gains', 'a_questionner']
export type SituationCoutValeurApi = 'retenue' | 'projetee' | 'non_retenue'
export type NonPlaceeCoutValeurApi = { initiative: string; titre: string; portefeuille: string | null; cout: number; dedans: boolean; situation: SituationCoutValeurApi }
export type PointCoutValeurApi = NonPlaceeCoutValeurApi & { valeur: number; notes: NotesValeurApi; comptees: number; quadrant: QuadrantCoutValeurApi }
export type CoutValeurApi = {
  campagne: string
  nature: 'annuelle' | 'periode'
  portefeuilles: readonly string[]
  /** Portefeuilles de l'exercice, dans son ordre : rang de la teinte et de la forme (stables d'une campagne à l'autre). */
  ordrePortefeuilles: readonly string[]
  portefeuille: string | null
  seuilValeur: number
  medianeCout: number | null
  effectifs: Record<QuadrantCoutValeurApi, number>
  points: readonly PointCoutValeurApi[]
  nonPlacees: readonly NonPlaceeCoutValeurApi[]
}

export const urlCoutValeur = (campagne: string, portefeuille: string | null): string =>
  `budget/campagnes/${encodeURIComponent(campagne)}/cout-valeur${portefeuille === null ? '' : `?portefeuille=${encodeURIComponent(portefeuille)}`}`

// --- Géométrie (viewBox de la maquette, écran 4) ---

export const VUE_CV = { largeur: 760, hauteur: 400, gauche: 58, droite: 22, haut: 20, bas: 46 } as const
const K = 1_000
const X0 = VUE_CV.gauche
const X1 = VUE_CV.largeur - VUE_CV.droite
const Y0 = VUE_CV.haut
const Y1 = VUE_CV.hauteur - VUE_CV.bas

/** Borne de l'abscisse en euros : 12 % au-delà du plus grand coût, arrondie au demi-million supérieur, au moins un million. */
export const coutMax = (points: readonly { cout: number }[]): number => Math.max(K * K, Math.ceil((Math.max(0, ...points.map((p) => p.cout)) * 1.12) / (500 * K)) * 500 * K)
export type EchelleCv = { x: (cout: number) => number; y: (valeur: number) => number; max: number }
export const echelleCv = (points: readonly { cout: number }[]): EchelleCv => {
  const max = coutMax(points)
  return { max, x: (cout) => X0 + (cout / max) * (X1 - X0), y: (valeur) => Y1 - ((valeur - 1) / 4) * (Y1 - Y0) }
}
/** Graduations : valeurs 1 à 5 en ordonnée ; coûts tous les 500 K€ (1 000 K€ au-delà de 3 000 K€) en abscisse, en euros. */
export const graduationsCv = (e: EchelleCv): { valeurs: { n: number; y: number }[]; couts: { euros: number; x: number }[] } => {
  const pas = (e.max > 3_000 * K ? 1_000 : 500) * K
  return {
    valeurs: [1, 2, 3, 4, 5].map((n) => ({ n, y: e.y(n) })),
    couts: Array.from({ length: Math.floor(e.max / pas) + 1 }, (_, i) => ({ euros: i * pas, x: e.x(i * pas) })),
  }
}
export const CADRE_CV = { x0: X0, x1: X1, y0: Y0, y1: Y1 } as const

/** Repères de quadrant : la zone Quick wins (en haut à gauche de la médiane et du seuil) et la place des quatre titres. */
export const reperesCv = (e: EchelleCv, mediane: number, seuil: number) => {
  const xm = e.x(mediane)
  const ym = e.y(seuil)
  return {
    xm, ym,
    zone: { x: X0, y: Y0, largeur: xm - X0, hauteur: ym - Y0 },
    titres: [
      { code: 'quick_wins', x: X0 + 8, y: Y0 + 16, ancre: 'start' },
      { code: 'projets_majeurs', x: X1 - 8, y: Y0 + 16, ancre: 'end' },
      { code: 'petits_gains', x: X0 + 8, y: Y1 - 8, ancre: 'start' },
      { code: 'a_questionner', x: X1 - 8, y: Y1 - 8, ancre: 'end' },
    ] as const,
  }
}

/**
 * Forme et teinte d'un portefeuille (RG-CXV-08) : son rang dans l'exercice (`teintePortefeuille`, comme la grille), stable d'une campagne à l'autre. Teinte
 * `--cout-valeur-N` (1 à 6) ; forme rond, triangle, carré, losange selon le même rang. Sans portefeuille (ou inconnu) : rond neutre, teinte 0.
 */
export type FormeCv = 'rond' | 'carre' | 'triangle' | 'losange'
const FORMES: readonly FormeCv[] = ['rond', 'triangle', 'carre', 'losange']
export const marqueCv = (ordre: readonly string[], code: string | null): { forme: FormeCv; teinte: number } => {
  const teinte = code === null ? 0 : teintePortefeuille(ordre, code)
  return { forme: teinte === 0 ? 'rond' : (FORMES[(teinte - 1) % FORMES.length] ?? 'rond'), teinte }
}
/** Tracé d'une marque centrée en (x, y), rayon visuel 7. */
export const traceCv = (forme: FormeCv, x: number, y: number, r = 7): string => {
  switch (forme) {
    case 'carre': return `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}Z`
    case 'triangle': return `M${x} ${y - r - 1}L${x + r + 1} ${y + r - 1}L${x - r - 1} ${y + r - 1}Z`
    case 'losange': return `M${x} ${y - r - 2}L${x + r + 2} ${y}L${x} ${y + r + 2}L${x - r - 2} ${y}Z`
    default: return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
  }
}
/** Place d'un point en pourcentage du dessin (calque des cibles focalisables, posé par le CSSOM). */
export const pourcentCv = (x: number, y: number): { gauche: number; haut: number } => ({ gauche: (x / VUE_CV.largeur) * 100, haut: (y / VUE_CV.hauteur) * 100 })
