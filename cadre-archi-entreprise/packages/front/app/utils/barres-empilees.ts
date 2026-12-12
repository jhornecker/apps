/** Barres empilées (UX-E04-F09) : types du graphique et géométrie pure (échelle, rectangles). Aucune règle métier : on met à l'échelle ce qui est reçu. */
export type SegmentBarre = { readonly cle: string; readonly libelle: string; readonly valeur: number; readonly genre: 'teinte' | 'run' | 'reliquat'; readonly teinte?: number
  /** Segment teinté recouvert d'un voile hachuré (reliquats d'un portefeuille). */
  readonly hachure?: boolean
  /** Groupe du tableau équivalent : les segments d'un même groupe s'additionnent (un portefeuille = nouvelles + reliquats). */
  readonly groupe?: string
  /** Segment en clair (projetées de l'annuelle, UX-E04-F18). */
  readonly clair?: boolean
}
/** Entrée de la légende sous le graphique. */
export type EntreeLegendeBarres = { readonly cle: string; readonly libelle: string; readonly genre: 'teinte' | 'run' | 'hachure' | 'clair' | 'repere'; readonly teinte?: number }
export type ColonneBarres = {
  readonly cle: string
  readonly libelle: string
  readonly segments: readonly SegmentBarre[]
  /** Un séparateur est tracé après cette colonne (limite d'exercice). */
  readonly separateurApres?: boolean
  /** Colonne mise en évidence (dépassement de capacité). */
  readonly alerte?: boolean
  /** Colonne hors de l'exercice : estompée. */
  readonly estompee?: boolean
  /** Repère propre à la colonne (base du trimestre, UX-E04-F18), tracé sur sa seule largeur. */
  readonly repere?: number | null
}
/**
 * Repère horizontal du graphe. `valeurs` (une par colonne, nulle = pas de repère sur cette colonne) : le repère suit chaque colonne en escalier
 * (capacité staffée du trimestre) ; `valeur` sert alors à l'échelle (le plus haut) et la légende ne donne pas de chiffre.
 */
export type RepereBarres = {
  readonly cle: string; readonly libelle: string; readonly valeur: number; readonly genre: 'repere' | 'capacite' | 'moyenne'; readonly valeurs?: readonly (number | null)[]
}

/** Tracé SVG en escalier d'un repère par colonne : un palier par colonne connue, une marche verticale entre deux paliers voisins. */
export const traceEscalier = (valeurs: readonly (number | null)[], gauche: number, pas: number, y: (v: number) => number): string => {
  let d = ''
  let precedent: number | null = null
  valeurs.forEach((v, i) => {
    if (v === null) { precedent = null; return }
    const x0 = gauche + i * pas
    d += precedent === null ? `M${String(x0)} ${String(y(v))}` : `L${String(x0)} ${String(y(v))}`
    d += `L${String(x0 + pas)} ${String(y(v))}`
    precedent = v
  })
  return d.trim()
}

export const positifs = (c: ColonneBarres): number => c.segments.reduce((s, x) => s + Math.max(0, x.valeur), 0)
export const negatifs = (c: ColonneBarres): number => c.segments.reduce((s, x) => s + Math.min(0, x.valeur), 0)
export const totalColonne = (c: ColonneBarres): number => c.segments.reduce((s, v) => s + v.valeur, 0)

export type RectBarre = { cle: string; x: number; y: number; hauteur: number; classe: string; reliquat: boolean; hachure: boolean; clair: boolean }
/** Rectangles d'une colonne : positifs empilés au-dessus de la ligne zéro, négatifs en dessous. `y` : ordonnée d'une valeur ; `echelle` : pixels par unité. */
export const rectsColonne = (c: ColonneBarres, x: number, y: (valeur: number) => number, echelle: number): RectBarre[] => {
  let haut = 0
  let bas = 0
  return c.segments.filter((s) => s.valeur !== 0).map((s) => {
    const classe = s.genre === 'teinte' ? `teinte-${String(s.teinte ?? 0)}` : s.genre
    const r = { cle: s.cle, x, hauteur: Math.abs(s.valeur) * echelle, classe, reliquat: s.genre === 'reliquat', hachure: s.hachure === true, clair: s.clair === true }
    if (s.valeur > 0) {
      haut += s.valeur
      return { ...r, y: y(haut) }
    }
    const negatif = { ...r, y: y(bas) }
    bas += s.valeur
    return negatif
  })
}
