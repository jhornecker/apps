import { nouveauNonce, injecterNonce, politiqueCsp } from '../bff/securite'

/** Pages HTML : un nonce par réponse pour les blocs en ligne de Nuxt, CSP ajustée en conséquence (sauf en développement : la CSP de développement est posée par le middleware de sécurité). */
export default defineNitroPlugin((nitro) => {
  if (import.meta.dev) return
  nitro.hooks.hook('render:response', (reponse) => {
    const type = String(reponse.headers?.['content-type'] ?? '')
    if (typeof reponse.body !== 'string' || !type.includes('text/html')) return
    const nonce = nouveauNonce()
    reponse.body = injecterNonce(reponse.body, nonce)
    reponse.headers = { ...reponse.headers, 'content-security-policy': politiqueCsp(nonce) }
  })
})
