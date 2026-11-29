import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

/** Chiffrement AES-256-GCM des cookies : le contenu est illisible et inaltérable côté navigateur. */
const cle = (secret: string): Buffer => Buffer.from(hkdfSync('sha256', secret, 'cadre-bff', 'cookie-v1', 32))

export type Charge = Readonly<Record<string, string | number>> & { readonly exp: number }

/** `nom` sert de donnée authentifiée : un cookie ne peut pas être rejoué sous un autre nom. */
export const sceller = (nom: string, charge: Charge, secret: string): string => {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', cle(secret), iv)
  c.setAAD(Buffer.from(nom))
  const chiffre = Buffer.concat([c.update(JSON.stringify(charge), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), chiffre]).toString('base64url')
}

/** `undefined` si le cookie est altéré, mal formé, d'une autre clé ou expiré. */
export const desceller = (nom: string, valeur: string, secret: string, maintenantS: number): Charge | undefined => {
  try {
    const brut = Buffer.from(valeur, 'base64url')
    if (brut.length < 12 + 16 + 2) return undefined
    const d = createDecipheriv('aes-256-gcm', cle(secret), brut.subarray(0, 12))
    d.setAAD(Buffer.from(nom))
    d.setAuthTag(brut.subarray(12, 28))
    const texte = Buffer.concat([d.update(brut.subarray(28)), d.final()]).toString('utf8')
    const charge: unknown = JSON.parse(texte)
    if (typeof charge !== 'object' || charge === null || typeof (charge as { exp?: unknown }).exp !== 'number') return undefined
    const c = charge as Charge
    return c.exp > maintenantS ? c : undefined
  } catch {
    return undefined
  }
}

export type OptionsCookie = { readonly securise: boolean; readonly path: string; readonly maxAgeS: number }

/** `HttpOnly`, `SameSite=Lax`, `Secure` si l'URL publique est en https. */
export const serialiserCookie = (nom: string, valeur: string, o: OptionsCookie): string =>
  [`${nom}=${valeur}`, `Path=${o.path}`, `Max-Age=${String(o.maxAgeS)}`, 'HttpOnly', 'SameSite=Lax', ...(o.securise ? ['Secure'] : [])].join('; ')

export const effacerCookie = (nom: string, o: Omit<OptionsCookie, 'maxAgeS'>): string => serialiserCookie(nom, '', { ...o, maxAgeS: 0 })
