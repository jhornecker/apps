// Géométrie de la carte TIME (vue 780 × 560), reprise à l'identique de `front/app/utils/carte-time.ts` : le service de rendu reçoit des bulles
// déjà placées, comme l'écran. Un test compare les deux calculs (mêmes notes, mêmes rangs → mêmes positions) pour qu'ils ne divergent pas.

const X0 = 70
const X1 = 760
const Y0 = 20
const Y1 = 500
const RAYON_INCONNU = 10
const MARGE_RANG = 4
const DECALAGE_MAX = 40

export const xSante = (note: number): number => X0 + ((note - 0.5) / 5) * (X1 - X0)
export const yAdequation = (note: number): number => Y0 + ((5.9 - note) / 5.7) * (Y1 - Y0)

export type PlacableTime = { sante: number; adequation: number; rayon: number | null; rang: number; ecart: boolean }
export type BulleTime = { cx: number; cy: number; r: number; inconnu: boolean; etiquette: { x: number; y: number; ancre: 'start' | 'end' | 'middle' } }

/** Place une bulle : mêmes règles que l'écran (centre par les notes, bulles de mêmes notes en cercle, étiquette tournée vers l'extérieur). */
export const bulleTime = (p: PlacableTime, voisins: readonly PlacableTime[] = []): BulleTime => {
  const r = p.rayon ?? RAYON_INCONNU
  const memeCase = voisins.filter((v) => v.sante === p.sante && v.adequation === p.adequation)
  const k = Math.max(memeCase.length, p.rang + 1)
  const ecart = p.ecart ? 6 : 0
  if (k > 1) {
    const plusGros = Math.max(r, ...memeCase.map((v) => v.rayon ?? RAYON_INCONNU))
    const distance = Math.min(plusGros + MARGE_RANG, DECALAGE_MAX)
    const angle = Math.PI + (2 * Math.PI * p.rang) / k
    const cx = xSante(p.sante) + Math.round(Math.cos(angle) * distance * 10) / 10
    const cy = yAdequation(p.adequation) + Math.round(Math.sin(angle) * distance * 10) / 10
    const cos = Math.cos(angle)
    const etiquette = cos < -0.2
      ? { x: cx - r - 8 - ecart, y: cy + 1, ancre: 'end' as const }
      : cos > 0.2
        ? { x: cx + r + 8 + ecart, y: cy + 1, ancre: 'start' as const }
        : { x: cx, y: Math.sin(angle) < 0 ? cy - r - (p.ecart ? 30 : 22) : cy + r + (p.ecart ? 24 : 16), ancre: 'middle' as const }
    return { cx, cy, r, inconnu: p.rayon === null, etiquette }
  }
  const cx = xSante(p.sante)
  const cy = yAdequation(p.adequation)
  const gauche = p.sante >= 5
  const dessous = !gauche && voisins.some((v) => v !== p && v.adequation === p.adequation && v.sante > p.sante && v.sante - p.sante <= 2)
  const etiquette = dessous
    ? { x: cx, y: cy + r + (p.ecart ? 24 : 16), ancre: 'middle' as const }
    : { x: gauche ? cx - r - 8 - ecart : cx + r + 8 + ecart, y: cy + 1, ancre: gauche ? ('end' as const) : ('start' as const) }
  return { cx, cy, r, inconnu: p.rayon === null, etiquette }
}
