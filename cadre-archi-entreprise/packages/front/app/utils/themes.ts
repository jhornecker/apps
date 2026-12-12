/** Thèmes disponibles ; `clair` est le défaut (`:root`, sans attribut). La liste est fermée. */
export const THEMES = ['clair', 'ardoise', 'sombre', 'chaud'] as const
export type Theme = (typeof THEMES)[number]
export const THEME_PAR_DEFAUT: Theme = 'clair'
export const COOKIE_THEME = 'cadre_theme'

/** Valeur lue d'un cookie : hors de la liste fermée, on retombe sur le thème par défaut. */
export const themeValide = (valeur: unknown): Theme =>
  typeof valeur === 'string' && (THEMES as readonly string[]).includes(valeur) ? (valeur as Theme) : THEME_PAR_DEFAUT

/** Bascule sombre : du sombre vers le clair, de tout autre thème vers le sombre. */
export const basculerSombre = (courant: Theme): Theme => (courant === 'sombre' ? 'clair' : 'sombre')
