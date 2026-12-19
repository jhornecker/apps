import { createError } from 'h3'

/** Clé publique de l'émetteur d'essai (TECH-E03-P01a) : 404 si `CADRE_SESSION_ESSAI` n'est pas active. */
export default defineEventHandler((event) => {
  const essai = useSessionEssai()
  if (essai === undefined) throw createError({ statusCode: 404 })
  return repondre(event, essai.jwks())
})
