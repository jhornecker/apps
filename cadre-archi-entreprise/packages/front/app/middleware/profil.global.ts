import { rubriqueDeRoute } from '~/utils/menu'
import { accesRubrique } from '~/utils/menu-profil'
import { profilEffectif } from '~/utils/vue-en-tant-que'

/**
 * Pages par profil (carte des accès du 18 décembre 2026, front seulement) : une page masquée pour le profil affiché renvoie au Flash, avant que la page ne se monte.
 * Le serveur garde les droits ; ce garde ne fait que masquer, comme le menu.
 */
export default defineNuxtRouteMiddleware((to) => {
  const r = rubriqueDeRoute(to.path)
  if (r !== undefined && r.cle !== 'flash' && accesRubrique(profilEffectif.value, r.cle) === 'masque') return navigateTo({ path: '/flash', query: { masquee: r.cle } })
})
