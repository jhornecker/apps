import { basculerSombre, COOKIE_THEME, THEME_PAR_DEFAUT, themeValide, type Theme } from '~/utils/themes'

/**
 * Thème de l'utilisateur, mémorisé dans un cookie (lisible au rendu serveur : pas de flash). Valeur hors liste : `clair`.
 * Le cookie ne porte aucune donnée sensible ; `SameSite=Lax`, un an.
 */
export const useTheme = () => {
  const cookie = useCookie<string>(COOKIE_THEME, { default: () => THEME_PAR_DEFAUT, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const theme = computed<Theme>({
    get: () => themeValide(cookie.value),
    set: (valeur) => {
      cookie.value = themeValide(valeur)
    },
  })
  const basculer = (): void => {
    theme.value = basculerSombre(theme.value)
  }
  return { theme, basculer }
}
