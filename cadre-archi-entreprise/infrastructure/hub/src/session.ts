import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Cookie de session CHIFFRÉ (AES-256-GCM, nonce aléatoire par émission) : le navigateur ne voit ni l'identité de l'opérateur
 * ni le jeton anti-CSRF, et ne peut rien modifier sans que l'authentification GCM échoue. Format : v1.<base64url(nonce|étiquette|chiffré)>.
 */

export type Session = {
  /** Identifiant stable de l'opérateur (revendication `sub`). */
  readonly sub: string
  readonly nom: string
  /** Valeur du groupe ou du rôle qui a ouvert l'accès (affichée en haut de page). */
  readonly groupe: string
  /** Expiration, secondes depuis 1970. */
  readonly exp: number
  /** Jeton anti-CSRF propre à la session (champ caché de chaque formulaire POST). */
  readonly csrf: string
}

const PREFIXE = 'v1.'

export const sceller = (donnee: unknown, cle: Buffer): string => {
  const nonce = randomBytes(12)
  const chiffre = createCipheriv('aes-256-gcm', cle, nonce)
  const corps = Buffer.concat([chiffre.update(JSON.stringify(donnee), 'utf8'), chiffre.final()])
  return PREFIXE + Buffer.concat([nonce, chiffre.getAuthTag(), corps]).toString('base64url')
}

export const ouvrir = (valeur: string | undefined, cle: Buffer): unknown => {
  if (valeur === undefined || !valeur.startsWith(PREFIXE)) return undefined
  try {
    const brut = Buffer.from(valeur.slice(PREFIXE.length), 'base64url')
    if (brut.length < 12 + 16 + 1) return undefined
    const dechiffre = createDecipheriv('aes-256-gcm', cle, brut.subarray(0, 12))
    dechiffre.setAuthTag(brut.subarray(12, 28))
    return JSON.parse(Buffer.concat([dechiffre.update(brut.subarray(28)), dechiffre.final()]).toString('utf8')) as unknown
  } catch {
    return undefined
  }
}

const estSession = (v: unknown): v is Session => {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o['sub'] === 'string' && typeof o['nom'] === 'string' && typeof o['groupe'] === 'string' && typeof o['exp'] === 'number' && typeof o['csrf'] === 'string'
}

export const ouvrirSession = (valeur: string | undefined, cle: Buffer, maintenantS: number): Session | undefined => {
  const v = ouvrir(valeur, cle)
  return estSession(v) && v.exp > maintenantS ? v : undefined
}

export const nouveauJetonCsrf = (): string => randomBytes(32).toString('base64url')

/** Comparaison en temps constant de deux textes (longueurs différentes : faux, sans fuite sur le contenu). */
export const egalTempsConstant = (a: string, b: string): boolean => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
