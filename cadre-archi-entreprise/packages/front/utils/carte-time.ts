import type { CodeTime } from '~/utils/capacites'
import type { PointCarte } from '~/utils/notation'

// Géométrie de la carte TIME (maquette 02, viewBox 780 × 560) : le serveur rend les notes, le rayon et le rang ; le front ne fait que placer.

export const VUE = { largeur: 780, hauteur: 560 } as const
const X0 = 70
const X1 = 760
const Y0 = 20
const Y1 = 500
/** Rayon d'une bulle aux utilisateurs inconnus (contour pointillé, taille fixe). */
export const RAYON_INCONNU = 10
const DECALAGE_RANG = 18

export const xSante = (note: number): number => X0 + ((note - 0.5) / 5) * (X1 - X0)
export const yAdequation = (note: number): number => Y0 + ((5.9 - note) / 5.7) * (Y1 - Y0)

/** Les quatre quadrants (seuil entre 2 et 3 sur chaque axe) et la place de leur titre. */
export const quadrants = (): readonly { code: CodeTime; x: number; y: number; largeur: number; hauteur: number; titreX: number; titreY: number; bas: boolean }[] => {
  const xs = xSante(2.5)
  const ys = yAdequation(2.5)
  const q = (code: CodeTime, gauche: boolean, haut: boolean) => ({
    code,
    x: gauche ? X0 : xs,
    y: haut ? Y0 : ys,
    largeur: gauche ? xs - X0 : X1 - xs,
    hauteur: haut ? ys - Y0 : Y1 - ys,
    titreX: (gauche ? X0 : xs) + 14,
    titreY: haut ? Y0 + 24 : Y1 - 26,
    bas: !haut,
  })
  return [q('migrate', true, true), q('invest', false, true), q('eliminate', true, false), q('tolerate', false, false)]
}
export const seuils = () => ({ x: xSante(2.5), y: yAdequation(2.5), x0: X0, x1: X1, y0: Y0, y1: Y1 })
export const graduations = () => [1, 2, 3, 4, 5].map((n) => ({ n, x: xSante(n), y: yAdequation(n) }))
export const axes = () => ({ sante: { x: (X0 + X1) / 2, y: Y1 + 42 }, adequation: { x: 18, y: (Y0 + Y1) / 2 }, graduationX: Y1 + 18, graduationY: X0 - 12 })

export type Bulle = { cx: number; cy: number; r: number; inconnu: boolean; etiquette: { x: number; y: number; ancre: 'start' | 'end' | 'middle' }; revoir: { x: number; y: number }; anneau: number; decide: { x: number; y: number } }

type Placable = Pick<PointCarte, 'sante' | 'adequation' | 'rayon' | 'rang' | 'ecart'>

/**
 * Place une bulle : centre par les notes, décalé selon son rang parmi les bulles de mêmes notes. Étiquette à droite ; à gauche en bord
 * droit ; dessous quand une autre bulle de la même ligne est à moins de deux crans à droite (l'étiquette la couvrirait).
 */
export const bulle = (p: Placable, voisins: readonly Placable[] = []): Bulle => {
  const r = p.rayon ?? RAYON_INCONNU
  const angle = (p.rang * Math.PI) / 3
  const cx = xSante(p.sante) + (p.rang === 0 ? 0 : Math.cos(angle) * DECALAGE_RANG * Math.ceil(p.rang / 6))
  const cy = yAdequation(p.adequation) + (p.rang === 0 ? 0 : Math.sin(angle) * DECALAGE_RANG * Math.ceil(p.rang / 6))
  const ecart = p.ecart ? 6 : 0
  const gauche = p.sante >= 5
  const dessous = !gauche && voisins.some((v) => v !== p && v.adequation === p.adequation && v.sante > p.sante && v.sante - p.sante <= 2)
  const etiquette = dessous
    ? { x: cx, y: cy + r + (p.ecart ? 24 : 16), ancre: 'middle' as const }
    : { x: gauche ? cx - r - 8 - ecart : cx + r + 8 + ecart, y: cy + 1, ancre: gauche ? ('end' as const) : ('start' as const) }
  return {
    cx, cy, r, inconnu: p.rayon === null,
    etiquette,
    revoir: { x: cx + r * 0.72, y: cy - r * 0.72 },
    anneau: r + 6,
    decide: { x: cx, y: cy - r - 12 },
  }
}
