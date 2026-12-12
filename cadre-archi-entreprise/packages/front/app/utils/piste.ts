import { indexTrimestre } from '~/utils/trimestres'

/**
 * Géométrie de la piste des trimestres (frise des lots, Roadmap, onglet Planning de la fiche) : aucune règle de gestion, seulement des
 * positions dans une fenêtre de trimestres et le dessin d'un lien entre deux lignes.
 */

/** Niveau d'une dépendance non tenue : le serveur le calcule, la piste ne fait que le colorer. */
export type NiveauApi = 'orange' | 'rouge'

/** Colonne CSS (à partir de 1) et étendue d'un bloc dans la fenêtre, tronqué à ses bords ; `null` : hors fenêtre. */
export const placeDansFenetre = (fenetre: readonly string[], debut: string, duree: number): { colonne: number; etendue: number; coupeAvant: boolean; coupeApres: boolean } | null => {
  const premier = fenetre[0]
  if (premier === undefined) return null
  const a = indexTrimestre(debut) - indexTrimestre(premier)
  const b = a + duree - 1
  const dernier = fenetre.length - 1
  if (b < 0 || a > dernier) return null
  const deb = Math.max(0, a)
  const fin = Math.min(dernier, b)
  return { colonne: deb + 1, etendue: fin - deb + 1, coupeAvant: a < 0, coupeApres: b > dernier }
}

/** Écart en trimestres d'un déplacement horizontal de `dx` pixels sur une colonne de `largeurColonne`. */
export const ecartEnTrimestres = (dx: number, largeurColonne: number): number => (largeurColonne <= 0 ? 0 : Math.round(dx / largeurColonne) || 0)

/** Un déplacement de moins de quelques pixels est un clic, pas un glissement. */
export const SEUIL_GLISSEMENT = 4

/**
 * Position du jour dans la fenêtre de 24 mois (0 = 1er janvier de l'année de départ, 1 exclu = 1er janvier qui suit la fenêtre), ou `null` si le jour est hors fenêtre
 * ou illisible. Au prorata des jours du mois : la ligne « vous êtes ici » avance chaque jour, pas seulement chaque mois.
 */
export const fractionAujourdhui = (annee: number, aujourdhui: string, nbMois = 24): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(aujourdhui)
  if (m === null) return null
  const [a, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const joursDuMois = new Date(Date.UTC(a, mois, 0)).getUTCDate()
  if (mois < 1 || mois > 12 || jour < 1 || jour > joursDuMois) return null
  const ecoules = (a - annee) * 12 + (mois - 1) + (jour - 1) / joursDuMois
  const fraction = ecoules / nbMois
  return fraction >= 0 && fraction < 1 ? fraction : null
}

/** Mois de la fenêtre : initiale du mois selon la langue (`Intl`), 24 entrées à partir de janvier de l'année de départ. */
export const initialesMois = (annee: number, langue: string, nb = 24): readonly string[] =>
  Array.from({ length: nb }, (_, i) => new Intl.DateTimeFormat(langue, { month: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(annee, i, 1))))

/** Points d'attache d'un lien, en fraction de la fenêtre (0 à 1) et numéro de ligne. */
export type Tenon = { x1: number; x2: number; ligne1: number; ligne2: number }

/** Coude entre deux points d'attache, en unités du dessin (800 de large, 100 par ligne) : horizontal, vertical, horizontal. */
export const cheminCoude = (t: Tenon): string => {
  const x1 = Math.round(t.x1 * 800)
  const x2 = Math.round(t.x2 * 800)
  const y1 = t.ligne1 * 100 + 50
  const y2 = t.ligne2 * 100 + 50
  const xm = x2 >= x1 ? Math.round((x1 + x2) / 2) : x1 + 12
  return `M ${String(x1)} ${String(y1)} H ${String(xm)} V ${String(y2)} H ${String(x2)}`
}
