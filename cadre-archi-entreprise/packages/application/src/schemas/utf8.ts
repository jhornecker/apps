/** UTF-8 sans API de plateforme (l'application n'importe rien de Node ni du navigateur). */
export const versOctets = (texte: string): Uint8Array => {
  const octets: number[] = []
  for (const c of texte) {
    const p = c.codePointAt(0) ?? 0xfffd
    if (p < 0x80) octets.push(p)
    else if (p < 0x800) octets.push(0xc0 | (p >> 6), 0x80 | (p & 63))
    else if (p < 0x10000) octets.push(0xe0 | (p >> 12), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63))
    else octets.push(0xf0 | (p >> 18), 0x80 | ((p >> 12) & 63), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63))
  }
  return Uint8Array.from(octets)
}

/** Décodage tolérant : une séquence invalide devient U+FFFD. */
const longueurSuite = (b: number): number => {
  if (b < 0x80) return 0
  if (b >= 0xf0) return 3
  if (b >= 0xe0) return 2
  if (b >= 0xc0) return 1
  return -1
}

export const versTexte = (octets: Uint8Array): string => {
  let sortie = ''
  let i = 0
  while (i < octets.length) {
    const b = octets[i] ?? 0
    const n = longueurSuite(b)
    if (n < 0) {
      sortie += '\ufffd'
      i++
      continue
    }
    let p = n === 0 ? b : b & (0x3f >> n)
    let ok = true
    for (let k = 1; k <= n; k++) {
      const c = octets[i + k]
      if (c === undefined || (c & 0xc0) !== 0x80) {
        ok = false
        break
      }
      p = (p << 6) | (c & 63)
    }
    if (!ok || p > 0x10ffff) {
      sortie += '\ufffd'
      i++
    } else {
      sortie += String.fromCodePoint(p)
      i += n + 1
    }
  }
  return sortie
}
