import { computed } from 'vue'
import { basculerMenu, COOKIE_MENU, ETAT_MENU_PAR_DEFAUT, etatMenuValide, type EtatMenu } from '~/utils/menu-lateral'

/**
 * État du menu latéral. L'épinglage est mémorisé dans un cookie (lisible au rendu serveur : pas de flash, comme le thème).
 * Non épinglé, le menu est une barre d'icônes qui s'ouvre par-dessus le contenu (`survol`), sans jamais décaler la page.
 */
export const useMenu = () => {
  const cookie = useCookie<string>(COOKIE_MENU, { default: () => ETAT_MENU_PAR_DEFAUT, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const survol = useState<boolean>('menu-survol', () => false)
  // État partagé en mémoire entre la coque et le menu : chaque `useCookie` a sa propre copie, qui ne se resynchronise que si le
  // navigateur accepte le cookie. Sans cookie (aperçu dans un cadre isolé), le menu se repliait sans que la colonne suive.
  const partage = useState<EtatMenu>('menu-etat', () => etatMenuValide(cookie.value))
  const etat = computed<EtatMenu>({
    get: () => partage.value,
    set: (valeur) => {
      partage.value = etatMenuValide(valeur)
      cookie.value = partage.value
    },
  })
  const epingle = computed(() => etat.value === 'epingle')
  /** Largeur pleine : épinglé, ou barre ouverte par-dessus le contenu. */
  const ouvert = computed(() => epingle.value || survol.value)
  const basculer = (): void => {
    etat.value = basculerMenu(etat.value)
    survol.value = false
  }
  const ouvrir = (): void => {
    survol.value = true
  }
  const fermer = (): void => {
    survol.value = false
  }
  return { epingle, ouvert, survol, basculer, ouvrir, fermer }
}
