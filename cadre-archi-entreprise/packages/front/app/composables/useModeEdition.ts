import { computed } from 'vue'
import { COOKIE_MODE_CAMPAGNE, MODE_PAR_DEFAUT, modeValide, type ModeEdition } from '~/utils/mode-edition'

/**
 * Mode lecture / édition de la campagne, mémorisé dans un cookie (lisible au rendu serveur, sur le modèle de `useTheme`). Valeur hors
 * liste : `lecture`. Aucune donnée sensible ; `SameSite=Lax`, un an. Masque d'affichage seulement : le serveur reste juge des droits.
 */
export const useModeEdition = () => {
  const cookie = useCookie<string>(COOKIE_MODE_CAMPAGNE, { default: () => MODE_PAR_DEFAUT, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const mode = computed<ModeEdition>({
    get: () => modeValide(cookie.value),
    set: (valeur) => {
      cookie.value = modeValide(valeur)
    },
  })
  const edition = computed(() => mode.value === 'edition')
  const basculer = (): void => {
    mode.value = edition.value ? 'lecture' : 'edition'
  }
  return { mode, edition, basculer }
}
