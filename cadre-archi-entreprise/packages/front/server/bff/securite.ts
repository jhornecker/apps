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

export const nouveauNonce = (): string => randomBytes(16).toString('base64')

/** En-têtes posés sur toutes les réponses. Aucun `Access-Control-*` : CORS est fermé (même origine via le BFF). */
export const enTetesSecurite = (securise: boolean): Record<string, string> => ({
  'content-security-policy': politiqueCsp(),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  ...(securise ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
})

/** Ajoute le nonce aux blocs `<script>` et `<style>` en ligne (ceux sans `src`). */
export const injecterNonce = (html: string, nonce: string): string =>
  html.replace(/<(script|style)(?![^>]*\snonce=)((?:\s[^>]*)?)>/g, (m, balise: string, attrs: string) =>
    /\ssrc=/.test(attrs) ? m : `<${balise} nonce="${nonce}"${attrs}>`,
  )

export const METHODES_SURES = ['GET', 'HEAD', 'OPTIONS'] as const

/** Comparaison à temps constant du jeton CSRF reçu et du jeton de la session. */
export const csrfValide = (recu: string | undefined, attendu: string): boolean => {
  if (recu === undefined) return false
  const a = Buffer.from(recu)
  const b = Buffer.from(attendu)
  return a.length === b.length && timingSafeEqual(a, b)
}
