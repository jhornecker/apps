/** Empreinte SHA-256 en hexadécimal par WebCrypto (Node et navigateur), sans importer d'API de plateforme. */
type Subtle = { digest(algorithme: string, donnees: Uint8Array): Promise<ArrayBuffer> }

const estSubtle = (v: unknown): v is Subtle => typeof v === 'object' && v !== null && 'digest' in v && typeof v.digest === 'function'

const subtle = (): Subtle => {
  const crypto: unknown = Reflect.get(globalThis, 'crypto')
  const candidat: unknown = typeof crypto === 'object' && crypto !== null ? Reflect.get(crypto, 'subtle') : undefined
  if (!estSubtle(candidat)) throw new Error('webcrypto_indisponible')
  return candidat
}

export const sha256Hex = async (octets: Uint8Array): Promise<string> => {
  const empreinte = new Uint8Array(await subtle().digest('SHA-256', octets))
  return Array.from(empreinte, (o) => o.toString(16).padStart(2, '0')).join('')
}
