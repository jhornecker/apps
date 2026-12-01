import { randomBytes, timingSafeEqual } from 'node:crypto'

const SOURCES_FERMEES = [
  "default-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
]

/**
 * CSP stricte, sans `unsafe-inline`. Sans nonce, aucun script ni style en ligne ; avec nonce (pages HTML),
 * seuls les blocs en ligne portant ce nonce passent (état initial de Nuxt).
 */
export const politiqueCsp = (nonce?: string): string => {
  const n = nonce === undefined ? '' : ` 'nonce-${nonce}'`
  return [`script-src 'self'${n}`, `style-src 'self'${n}`, ...SOURCES_FERMEES].join('; ')
}

/**
 * CSP du seul serveur de développement (`nuxt dev`) : Vite et Nuxt y injectent des scripts et des styles en ligne
 * (état `window.__NUXT__`, rechargement à chaud par WebSocket) que la CSP stricte bloque, et l'application ne se monte pas.
 * Seuls `script-src`, `style-src`, `img-src`, `font-src` et `connect-src` changent. Jamais utilisée dans un build de
 * production : l'appelant la réserve à `import.meta.dev`.
 */
export const politiqueCspDeveloppement = (): string => {
  const assouplies: Record<string, string> = {
    'script-src': "script-src 'self' 'unsafe-inline'",
    'style-src': "style-src 'self' 'unsafe-inline'",
    'img-src': "img-src 'self' data: blob:",
    'font-src': "font-src 'self' data:",
    // Rechargement à chaud : WebSocket vers la machine locale seulement.
    'connect-src': "connect-src 'self' ws://localhost:* ws://127.0.0.1:*",
  }
  // Toutes les autres directives (default-src, object-src, base-uri, form-action, frame-ancestors) restent celles de la production.
  const fermees = SOURCES_FERMEES.filter((d) => !(d.split(' ')[0] as string in assouplies))
  return [...Object.values(assouplies), ...fermees].join('; ')
}

export const nouveauNonce = (): string => randomBytes(16).toString('base64')

/** En-têtes posés sur toutes les réponses. Aucun `Access-Control-*` : CORS est fermé (même origine via le BFF). */
export const enTetesSecurite = (securise: boolean, developpement = false): Record<string, string> => ({
  'content-security-policy': developpement ? politiqueCspDeveloppement() : politiqueCsp(),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  ...(securise ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
})

/**
 * Ajoute le nonce aux seuls blocs en ligne émis par Nuxt : le script d'état `window.__NUXT__` et les `<style>` du `<head>`.
 * Jamais de nonce « global » : un script injecté dans le corps (contenu rendu) resterait bloqué par la CSP.
 */
export const injecterNonce = (html: string, nonce: string): string => {
  const finTete = html.indexOf('</head>')
  const tete = finTete === -1 ? html : html.slice(0, finTete)
  const corps = finTete === -1 ? '' : html.slice(finTete)
  const nonceTete = tete.replaceAll(/<style(?![^>]*\snonce=)([^>]*)>/g, `<style nonce="${nonce}"$1>`)
  const nonceScript = (h: string): string => h.replaceAll(/<script>(?=\s*window\.__NUXT__)/g, `<script nonce="${nonce}">`)
  return nonceScript(nonceTete) + nonceScript(corps)
}

export const METHODES_SURES = ['GET', 'HEAD', 'OPTIONS'] as const

/** Comparaison à temps constant du jeton CSRF reçu et du jeton de la session. */
export const csrfValide = (recu: string | undefined, attendu: string): boolean => {
  if (recu === undefined) return false
  const a = Buffer.from(recu)
  const b = Buffer.from(attendu)
  return a.length === b.length && timingSafeEqual(a, b)
}
