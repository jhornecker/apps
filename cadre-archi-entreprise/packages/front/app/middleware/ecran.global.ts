/** Chaque navigation repart d'un écran sans titre ni fil : la page suivante pose les siens. */
export default defineNuxtRouteMiddleware(() => {
  useEcran().value = {}
})
