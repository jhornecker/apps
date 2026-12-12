/** Octets → base64, par blocs (un gros fichier ne doit pas dépasser la pile d'arguments). */
export const base64 = (octets: Uint8Array): string => {
  let s = ''
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCodePoint(...octets.subarray(i, i + 0x8000))
  return btoa(s)
}
