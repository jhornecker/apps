/**
 * Chaque navigation vers une autre page repart d'un écran sans titre ni fil : la page suivante pose les siens.
 * Un simple changement de paramètre d'URL sur la même page (onglet, filtre) ne remet rien à zéro : la page ne se recharge pas et ne reposerait pas son titre.
 */
export default defineNuxtRouteMiddleware((to, from) => {
  if (to.path === from.path) return
  useEcran().value = {}
})
