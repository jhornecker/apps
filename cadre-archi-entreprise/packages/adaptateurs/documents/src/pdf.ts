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
const concatener = (morceaux: Uint8Array[], taille: number): Uint8Array => {
  const tout = new Uint8Array(taille)
  let p = 0
  for (const m of morceaux) {
    tout.set(m, p)
    p += m.length
  }
  return tout
}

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
  return concatener(morceaux, taille)
}

const ECHAPPEMENTS: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }

/** Séquence d'échappement commençant à l'indice `i` (sur l'antislash) : texte produit et indice suivant. */
const echappement = (c: string, i: number): [string, number] => {
  const suite = c[i + 1] ?? ''
  const octal = /^[0-7]{1,3}/.exec(c.slice(i + 1, i + 4))?.[0]
  if (octal !== undefined) return [String.fromCodePoint(Number.parseInt(octal, 8) & 0xff), i + 1 + octal.length]
  return [suite === '\n' || suite === '\r' ? '' : (ECHAPPEMENTS[suite] ?? suite), i + 2]
}

/** Texte de la chaîne littérale qui commence à `debut` (sur la parenthèse ouvrante) ; retourne le texte et l'indice suivant. */
const chaine = (c: string, debut: number): [string, number] => {
  let i = debut + 1
  let profondeur = 1
  let s = ''
  while (i < c.length && profondeur > 0) {
    const ch = c[i] as string
    if (ch === '\\') {
      const [texte, suite] = echappement(c, i)
      s += texte
      i = suite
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
  const propre = h.replaceAll(/\s+/g, '')
  if (!/^feff([0-9a-f]{4})*$/i.test(propre)) return ''
  let s = ''
  for (let i = 4; i + 4 <= propre.length; i += 4) s += String.fromCodePoint(Number.parseInt(propre.slice(i, i + 4), 16))
  return s
}

interface EtatTexte {
  sortie: string
  dansTexte: boolean
  dansTableau: boolean
  nombres: number[]
  dernierY: number | undefined
}

const lireChaineLitterale = (c: string, i: number, e: EtatTexte): number => {
  const [s, suite] = chaine(c, i)
  if (e.dansTexte) e.sortie += s
  e.nombres = []
  return suite
}

/** Chaîne hexadécimale à partir de `i` ; `undefined` si elle n'est pas fermée (fin de la lecture). */
const lireHexadecimale = (c: string, i: number, e: EtatTexte): number | undefined => {
  const fin = c.indexOf('>', i)
  if (fin === -1) return undefined
  if (e.dansTexte) e.sortie += hexadecimale(c.slice(i + 1, fin))
  return fin + 1
}

const passerCommentaire = (c: string, i: number): number => {
  const fin = c.indexOf('\n', i)
  return fin === -1 ? c.length : fin + 1
}

const passerNom = (c: string, debut: number): number => {
  let i = debut + 1
  while (i < c.length && !/[\s/()<>[\]%]/.test(c[i] as string)) i++
  return i
}

const lireNombre = (c: string, i: number, e: EtatTexte): number => {
  let j = i + 1
  while (j < c.length && /[\d.]/.test(c[j] as string)) j++
  const n = Number(c.slice(i, j))
  if (Number.isFinite(n)) {
    if (e.dansTableau && e.dansTexte && n < -200) e.sortie += ' '
    e.nombres.push(n)
    if (e.nombres.length > 6) e.nombres.shift()
  }
  return j
}

/** Opérateurs qui conservent les nombres lus (positionnement) ; les autres les remettent à zéro. */
const OPERATEURS_POSITION: ReadonlySet<string> = new Set(['Tm', 'Td', 'TD'])

const operateurDeTexte = (op: string, e: EtatTexte): void => {
  if (op === 'Td' || op === 'TD') e.sortie += (e.nombres.at(-1) ?? 0) === 0 ? ' ' : '\n'
  else if (op === 'T*' || op === "'" || op === '"') e.sortie += '\n'
  else if (op === 'Tm') {
    const y = e.nombres.at(-1)
    e.sortie += e.dernierY !== undefined && y !== undefined && y === e.dernierY ? ' ' : '\n'
    e.dernierY = y
  }
}

const appliquerOperateur = (op: string, e: EtatTexte): void => {
  if (op === 'BT') {
    e.dansTexte = true
    return
  }
  if (op === 'ET') {
    if (e.dansTexte) e.sortie += '\n'
    e.dansTexte = false
    return
  }
  if (e.dansTexte) operateurDeTexte(op, e)
  if (!OPERATEURS_POSITION.has(op)) e.nombres = []
}

const lireOperateur = (c: string, i: number, e: EtatTexte): number => {
  let j = i + 1
  while (j < c.length && /[A-Za-z0-9'"*]/.test(c[j] as string)) j++
  appliquerOperateur(c.slice(i, j), e)
  return j
}

/** Lit l'élément qui commence à `i` ; retourne l'indice suivant, `undefined` pour arrêter la lecture. */
const avancer = (c: string, i: number, e: EtatTexte): number | undefined => {
  const ch = c[i] as string
  if (ch === '(') return lireChaineLitterale(c, i, e)
  if (ch === '<' && c[i + 1] !== '<') return lireHexadecimale(c, i, e)
  if (ch === '%') return passerCommentaire(c, i)
  if (ch === '[' || ch === ']') {
    e.dansTableau = ch === '['
    return i + 1
  }
  if (ch === '/') return passerNom(c, i)
  if (/[-+.\d]/.test(ch)) return lireNombre(c, i, e)
  if (/[A-Za-z'"*]/.test(ch)) return lireOperateur(c, i, e)
  return i + 1
}

/** Texte d'un flux de contenu : chaînes entre `BT` et `ET`, retours à la ligne aux déplacements verticaux, espace pour un fort crénage. */
const texteDuFlux = (c: string): string => {
  const etat: EtatTexte = { sortie: '', dansTexte: false, dansTableau: false, nombres: [], dernierY: undefined }
  let i: number | undefined = 0
  while (i !== undefined && i < c.length) i = avancer(c, i, etat)
  return etat.sortie
}

const IGNORES = /\/Subtype\s*\/Image|\/Type\s*\/XRef|\/Type\s*\/ObjStm|\/Type\s*\/Metadata|\/FontFile|\/Length1|\/Type\s*\/EmbeddedFile|\/ICCBased|\/N\s+\d+\s*\/Alternate/

/** Contenu exploitable du flux dont le mot `stream` est en `s` ; `undefined` s'il est ignoré ou d'un filtre non pris en charge. */
const contenuDuFlux = (octets: Uint8Array, texte: string, s: number, debut: number, fin: number): Uint8Array | undefined => {
  const dictionnaire = texte.slice(Math.max(0, texte.lastIndexOf('obj', s)), s)
  if (IGNORES.test(dictionnaire)) return undefined
  const filtre = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(dictionnaire)?.[1]
  if (filtre === undefined) return octets.subarray(debut, fin)
  if (/^\[?\s*\/(FlateDecode|Fl)\s*\]?$/.test(filtre)) return decompresser(octets.subarray(debut, fin))
  return undefined
}

const debutDuFlux = (texte: string, s: number): number => {
  let debut = s + 6
  if (texte[debut] === '\r') debut++
  if (texte[debut] === '\n') debut++
  return debut
}

/** Prochain flux à partir de `pos` (les `endstream` rencontrés sont sautés) ; `undefined` s'il n'y en a plus ou s'il n'est pas fermé. */
const prochainFlux = (texte: string, pos: number): { s: number; debut: number; fin: number } | undefined => {
  let depart = pos
  while (depart < texte.length) {
    const s = texte.indexOf('stream', depart)
    if (s === -1) return undefined
    if (texte.startsWith('endstream', s - 3)) {
      depart = s + 6
      continue
    }
    const debut = debutDuFlux(texte, s)
    const fin = texte.indexOf('endstream', debut)
    return fin === -1 ? undefined : { s, debut, fin }
  }
  return undefined
}

const estPdf = (octets: Uint8Array): boolean =>
  octets[0] === 0x25 && octets[1] === 0x50 && octets[2] === 0x44 && octets[3] === 0x46 && octets[4] === 0x2d

const verifierLisible = (sortie: PassageDocument[]): void => {
  const tout = sortie.map((p) => p.texte).join(' ')
  const lisibles = (nettoyer(tout).match(/[\p{L}\p{N}\s.,;:'"()%€$&@#/+*=?!–—-]/gu) ?? []).length
  const lettres = (tout.match(/\p{L}/gu) ?? []).length
  if (sortie.length === 0 || lettres < 10 || lisibles < tout.length * 0.85) refuser('illisible')
}

/**
 * PDF : texte seul, sans bibliothèque tierce. Flux décompressés (zlib, plafonnés), opérateurs de texte lus, un passage par flux
 * contenant du texte (repère `p. N` approximatif). Chiffré, scanné (aucun texte) ou à polices sans encodage lisible : refusé `illisible`.
 */
export const lirePdf = (octets: Uint8Array): PassageDocument[] => {
  if (!estPdf(octets)) return refuser('format')
  const texte = latin1.decode(octets)
  if (/\/Encrypt\b/.test(texte)) return refuser('illisible')
  const sortie: PassageDocument[] = []
  let total = 0
  let nombre = 0
  for (let flux = prochainFlux(texte, 0); flux !== undefined; flux = prochainFlux(texte, flux.fin + 9)) {
    if (++nombre > LIMITES_PDF.flux) return refuser('structure')
    const contenu = contenuDuFlux(octets, texte, flux.s, flux.debut, flux.fin)
    if (contenu === undefined) continue
    total += contenu.length
    if (total > LIMITES_PDF.octetsTotal) return refuser('taille')
    const c = latin1.decode(contenu)
    if (!/\bBT\b/.test(c) || !/\bET\b/.test(c)) continue
    sortie.push(...passages(`p. ${String(sortie.length + 1)}`, texteDuFlux(c)))
  }
  verifierLisible(sortie)
  return sortie
}
