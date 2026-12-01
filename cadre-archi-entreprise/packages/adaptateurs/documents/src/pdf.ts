import { Unzlib } from 'fflate'
import type { PassageDocument } from '@cadre/application'
import { refuser } from './refus.ts'
import { nettoyer, passages } from './texte.ts'

/** Plafonds de décompression : par flux et au total (une bombe est arrêtée au plafond). */
export const LIMITES_PDF = { octetsParFlux: 5 * 1024 * 1024, octetsTotal: 40 * 1024 * 1024, flux: 5000 } as const

const latin1 = new TextDecoder('latin1')

/**
 * Décompresse un flux zlib par tranches de 4 Ko : une tranche ne peut gonfler qu'à ~4 Mo, donc une bombe est arrêtée au
 * plafond (et non après avoir tout décompressé).
 */
const TRANCHE = 4096
const decompresser = (donnees: Uint8Array): Uint8Array | undefined => {
  const morceaux: Uint8Array[] = []
  let taille = 0
  let depasse = false
  const z = new Unzlib((morceau) => {
    taille += morceau.length
    if (taille > LIMITES_PDF.octetsParFlux) depasse = true
    else morceaux.push(morceau)
  })
  try {
    for (let o = 0; o < donnees.length && !depasse; o += TRANCHE) z.push(donnees.subarray(o, o + TRANCHE), o + TRANCHE >= donnees.length)
  } catch {
    return undefined
  }
  if (depasse) return refuser('taille')
  const tout = new Uint8Array(taille)
  let p = 0
  for (const m of morceaux) {
    tout.set(m, p)
    p += m.length
  }
  return tout
}

const ECHAPPEMENTS: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }

/** Texte de la chaîne littérale qui commence à `debut` (sur la parenthèse ouvrante) ; retourne le texte et l'indice suivant. */
const chaine = (c: string, debut: number): [string, number] => {
  let i = debut + 1
  let profondeur = 1
  let s = ''
  while (i < c.length && profondeur > 0) {
    const ch = c[i] as string
    if (ch === '\\') {
      const suite = c[i + 1] ?? ''
      const octal = /^[0-7]{1,3}/.exec(c.slice(i + 1, i + 4))?.[0]
      if (octal === undefined) {
        s += suite === '\n' || suite === '\r' ? '' : (ECHAPPEMENTS[suite] ?? suite)
        i += 2
      } else {
        s += String.fromCharCode(parseInt(octal, 8) & 0xff)
        i += 1 + octal.length
      }
      continue
    }
    if (ch === '(') profondeur++
    else if (ch === ')') {
      profondeur--
      if (profondeur === 0) break
    }
    s += ch
    i++
  }
  return [s, i + 1]
}

/** Chaîne hexadécimale : seul l'UTF-16BE à marque d'ordre (`FEFF`) est lu ; les codes de glyphes (polices à CID) ne sont pas du texte. */
const hexadecimale = (h: string): string => {
  const propre = h.replace(/\s+/g, '')
  if (!/^feff([0-9a-f]{4})*$/i.test(propre)) return ''
  let s = ''
  for (let i = 4; i + 4 <= propre.length; i += 4) s += String.fromCharCode(parseInt(propre.slice(i, i + 4), 16))
  return s
}

/** Texte d'un flux de contenu : chaînes entre `BT` et `ET`, retours à la ligne aux déplacements verticaux, espace pour un fort crénage. */
const texteDuFlux = (c: string): string => {
  let sortie = ''
  let dansTexte = false
  let dansTableau = false
  let nombres: number[] = []
  let dernierY: number | undefined
  let i = 0
  while (i < c.length) {
    const ch = c[i] as string
    if (ch === '(') {
      const [s, suite] = chaine(c, i)
      if (dansTexte) sortie += s
      nombres = []
      i = suite
    } else if (ch === '<' && c[i + 1] !== '<') {
      const fin = c.indexOf('>', i)
      if (fin === -1) break
      if (dansTexte) sortie += hexadecimale(c.slice(i + 1, fin))
      i = fin + 1
    } else if (ch === '%') {
      const fin = c.indexOf('\n', i)
      i = fin === -1 ? c.length : fin + 1
    } else if (ch === '[') {
      dansTableau = true
      i++
    } else if (ch === ']') {
      dansTableau = false
      i++
    } else if (ch === '/') {
      i++
      while (i < c.length && !/[\s/()<>[\]%]/.test(c[i] as string)) i++
    } else if (/[-+.\d]/.test(ch)) {
      let j = i + 1
      while (j < c.length && /[\d.]/.test(c[j] as string)) j++
      const n = Number(c.slice(i, j))
      if (Number.isFinite(n)) {
        if (dansTableau && dansTexte && n < -200) sortie += ' '
        nombres.push(n)
        if (nombres.length > 6) nombres.shift()
      }
      i = j
    } else if (/[A-Za-z'"*]/.test(ch)) {
      let j = i + 1
      while (j < c.length && /[A-Za-z0-9'"*]/.test(c[j] as string)) j++
      const op = c.slice(i, j)
      if (op === 'BT') dansTexte = true
      else if (op === 'ET') {
        if (dansTexte) sortie += '\n'
        dansTexte = false
      } else if (dansTexte) {
        if (op === 'Td' || op === 'TD') sortie += (nombres[nombres.length - 1] ?? 0) === 0 ? ' ' : '\n'
        else if (op === 'T*' || op === "'" || op === '"') sortie += '\n'
        else if (op === 'Tm') {
          const y = nombres[nombres.length - 1]
          sortie += dernierY !== undefined && y !== undefined && y === dernierY ? ' ' : '\n'
          dernierY = y
        }
      }
      if (op !== 'BT' && op !== 'ET') nombres = op === 'Tm' || op === 'Td' || op === 'TD' ? nombres : []
      i = j
    } else i++
  }
  return sortie
}

const IGNORES = /\/Subtype\s*\/Image|\/Type\s*\/XRef|\/Type\s*\/ObjStm|\/Type\s*\/Metadata|\/FontFile|\/Length1|\/Type\s*\/EmbeddedFile|\/ICCBased|\/N\s+\d+\s*\/Alternate/

/**
 * PDF : texte seul, sans bibliothèque tierce. Flux décompressés (zlib, plafonnés), opérateurs de texte lus, un passage par flux
 * contenant du texte (repère `p. N` approximatif). Chiffré, scanné (aucun texte) ou à polices sans encodage lisible : refusé `illisible`.
 */
export const lirePdf = (octets: Uint8Array): PassageDocument[] => {
  if (!(octets[0] === 0x25 && octets[1] === 0x50 && octets[2] === 0x44 && octets[3] === 0x46 && octets[4] === 0x2d)) return refuser('format')
  const texte = latin1.decode(octets)
  if (/\/Encrypt\b/.test(texte)) return refuser('illisible')
  const sortie: PassageDocument[] = []
  let total = 0
  let nombre = 0
  let pos = 0
  while (pos < texte.length) {
    const s = texte.indexOf('stream', pos)
    if (s === -1) break
    if (texte.startsWith('endstream', s - 3)) {
      pos = s + 6
      continue
    }
    let debut = s + 6
    if (texte[debut] === '\r') debut++
    if (texte[debut] === '\n') debut++
    const fin = texte.indexOf('endstream', debut)
    if (fin === -1) break
    pos = fin + 9
    if (++nombre > LIMITES_PDF.flux) return refuser('structure')
    const dictionnaire = texte.slice(Math.max(0, texte.lastIndexOf('obj', s)), s)
    if (IGNORES.test(dictionnaire)) continue
    const filtre = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(dictionnaire)?.[1]
    let contenu: Uint8Array | undefined
    if (filtre === undefined) contenu = octets.subarray(debut, fin)
    else if (/^\[?\s*\/(FlateDecode|Fl)\s*\]?$/.test(filtre)) contenu = decompresser(octets.subarray(debut, fin))
    if (contenu === undefined) continue
    total += contenu.length
    if (total > LIMITES_PDF.octetsTotal) return refuser('taille')
    const c = latin1.decode(contenu)
    if (!/\bBT\b/.test(c) || !/\bET\b/.test(c)) continue
    sortie.push(...passages(`p. ${String(sortie.length + 1)}`, texteDuFlux(c)))
  }
  const tout = sortie.map((p) => p.texte).join(' ')
  const lisibles = (nettoyer(tout).match(/[\p{L}\p{N}\s.,;:'"()%€$&@#/+*=?!–—-]/gu) ?? []).length
  const lettres = (tout.match(/\p{L}/gu) ?? []).length
  if (sortie.length === 0 || lettres < 10 || lisibles < tout.length * 0.85) return refuser('illisible')
  return sortie
}
