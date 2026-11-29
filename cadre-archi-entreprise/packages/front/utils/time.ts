import type { CodeTime } from '~/utils/capacites'

/** Matrice TIME (`GET /matrice-time`) : forme de la réponse, identique à `MatriceTime` de l'application. */
export type PointTime = {
  id: string
  titre: string
  adequationFonctionnelle: number | null
  santeTechnique: number | null
  ecart: boolean
}
export type MatriceApi = {
  total: number
  quadrants: Record<CodeTime, PointTime[]>
  nonClassees: PointTime[]
}

/** Ordre d'affichage (maquette 10) : ligne du haut (bonne adéquation) puis ligne du bas ; santé faible à gauche. */
export const QUADRANTS: readonly CodeTime[] = ['migrate', 'invest', 'eliminate', 'tolerate']

/** Couleur de statut (variable CSS du thème) de chaque quadrant, d'après la maquette. */
export const COULEUR_QUADRANT = { migrate: 'attente', invest: 'conforme', eliminate: 'ecart', tolerate: 'brouillon' } as const satisfies Record<CodeTime, string>

/** Un quadrant est dans la moitié haute (bonne adéquation) et/ou droite (technique saine). */
const HAUT: Readonly<Record<CodeTime, boolean>> = { migrate: true, invest: true, eliminate: false, tolerate: false }
const DROITE: Readonly<Record<CodeTime, boolean>> = { migrate: false, invest: true, eliminate: false, tolerate: true }

/** Plage des notes (1 à 5) de chaque moitié : faible = 1 à 2, bonne = 3 à 5 (seuil de `quadrantTime`, côté domaine). */
const PLAGE = { faible: [1, 2], bonne: [3, 5] } as const

const MARGE = 12
const reparti = (note: number | null, [min, max]: readonly [number, number]): number => {
  if (note === null) return 50
  const n = Math.min(max, Math.max(min, note))
  return MARGE + ((100 - 2 * MARGE) * (n - min)) / (max - min)
}

/**
 * Position d'un point dans son quadrant, en pourcentages du quadrant (`x` depuis la gauche, `y` depuis le haut). Les notes
 * placent le point à l'intérieur de la moitié de leur axe (une note hors du quadrant du classement est ramenée dedans) ;
 * une note absente donne le centre de l'axe. `rang` décale verticalement les points voisins pour qu'ils ne se superposent pas.
 */
export const positionDansQuadrant = (quadrant: CodeTime, point: Pick<PointTime, 'adequationFonctionnelle' | 'santeTechnique'>, rang: number): { x: number; y: number } => {
  const x = reparti(point.santeTechnique, DROITE[quadrant] ? PLAGE.bonne : PLAGE.faible)
  const depuisBas = reparti(point.adequationFonctionnelle, HAUT[quadrant] ? PLAGE.bonne : PLAGE.faible)
  const y = Math.min(88, Math.max(10, 100 - depuisBas + ((rang % 4) - 1.5) * 9))
  return { x, y }
}
