/**
 * Les routes du vrai serveur convertissent les fichiers par `Buffer` (base64). Le navigateur n'en a pas : ce substitut minimal couvre les deux usages
 * (`Buffer.from(base64, 'base64')`, `Buffer.from(octets).toString('base64')`) ; ne sert que si `Buffer` est absent.
 */
const versBase64 = (octets: Uint8Array): string => {
  let s = ''
  for (const o of octets) s += String.fromCharCode(o)
  return btoa(s)
}
const depuisBase64 = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))

export const installerTampon = (): void => {
  const g = globalThis as { Buffer?: unknown }
  if (g.Buffer !== undefined) return
  g.Buffer = {
    from: (valeur: string | Uint8Array, encodage?: string) => {
      const octets = typeof valeur === 'string' ? (encodage === 'base64' ? depuisBase64(valeur) : new TextEncoder().encode(valeur)) : Uint8Array.from(valeur)
      return Object.assign(octets, { toString: (e?: string) => (e === 'base64' ? versBase64(octets) : new TextDecoder().decode(octets)) })
    },
  }
}
