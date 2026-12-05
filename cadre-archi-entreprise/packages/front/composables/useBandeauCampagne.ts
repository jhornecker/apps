import { computed, ref, type Ref } from 'vue'
import { COOKIE_BANDEAU, estDeplie, etatsValides, type BandeauCampagneApi, type CleVue } from '~/utils/campagne'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Bandeau de la campagne : son contenu (`GET /budget/exercices/:id/bandeau`, toujours relu après une écriture) et l'état de son accordéon.
 * L'état, par vue, est mémorisé dans un cookie d'affichage (lisible au rendu serveur : pas de saut) ; défaut déplié en grille, replié en Roadmap.
 * Le serveur de l'API ne lit jamais ce cookie.
 */
export const useBandeauCampagne = (vue: Ref<CleVue>) => {
  const cookie = useCookie<unknown>(COOKIE_BANDEAU, { default: () => ({}), maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const deplie = computed(() => estDeplie(etatsValides(cookie.value), vue.value))
  const basculer = (): void => {
    cookie.value = { ...etatsValides(cookie.value), [vue.value]: !deplie.value }
  }
  const api = useApi()
  const bandeau = ref<BandeauCampagneApi | undefined>(undefined)
  const { erreur, dire } = useEnvoi()
  /** Relit le bandeau ; un échec laisse le dernier contenu connu et dit pourquoi. */
  const charger = async (exercice: string): Promise<void> => {
    if (exercice === '') return
    try {
      bandeau.value = await api.lire<BandeauCampagneApi>(`budget/exercices/${encodeURIComponent(exercice)}/bandeau`)
      erreur.value = ''
    } catch (e) {
      dire(e)
    }
  }
  return { bandeau, erreur, deplie, basculer, charger }
}
