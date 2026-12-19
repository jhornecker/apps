import { createError } from 'h3'

/** Session d'essai (TECH-E03-P01a, développement et CI seulement) : 404 si `CADRE_SESSION_ESSAI` n'est pas active. */
export default defineEventHandler(async (event) => {
  const essai = useSessionEssai()
  if (essai === undefined) throw createError({ statusCode: 404 })
  return repondre(event, await essai.ouvrir(versRequeteBff(event)))
})
