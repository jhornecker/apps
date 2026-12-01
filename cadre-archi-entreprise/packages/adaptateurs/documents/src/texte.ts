import type { PassageDocument } from '@cadre/application'

/** Plafonds : un passage reste lisible par un humain et par le modèle ; au-delà d'un million de caractères, le document est refusé. */
export const PASSAGE_MAX = 20_000
export const TEXTE_MAX = 1_000_000
export const REPERE_MAX = 120

/**
 * Texte d'un document normalisé : caractères de contrôle, de formatage invisible et de changement de sens d'écriture retirés
 * (ils servent à cacher du texte à l'œil), espaces réduits. Le texte reste une donnée : rien n'y est interprété.
 */
const invisible = (c: number): boolean =>
  (c < 0x20 && c !== 0x0a && c !== 0x09) || (c >= 0x7f && c <= 0x9f && c !== 0xa0) || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) ||
  (c >= 0x2060 && c <= 0x2064) || (c >= 0x2066 && c <= 0x2069) || c === 0xfeff || (c >= 0xfff9 && c <= 0xfffb)

export const nettoyer = (brut: string): string =>
  Array.from(brut.normalize('NFC').replaceAll(/\r\n?/g, '\n'), (ch) => {
    if ((ch.codePointAt(0) as number) === 0xa0) return ' '
    if (invisible(ch.codePointAt(0) as number)) return ''
    return ch
  })
    .join('')
    .replaceAll(/[ \t]+/g, ' ')
    .replaceAll(/ ?\n ?/g, '\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim()

export const repere = (texte: string): string => nettoyer(texte).replaceAll(/\s+/g, ' ').slice(0, REPERE_MAX)

/** Passage nettoyé et plafonné ; `undefined` s'il est vide. Un texte plus long est coupé en passages successifs du même repère. */
export const passages = (reperes: string, texte: string): PassageDocument[] => {
  const propre = nettoyer(texte)
  if (propre === '') return []
  const r = repere(reperes)
  const sortie: PassageDocument[] = []
  for (let i = 0; i < propre.length; i += PASSAGE_MAX) sortie.push({ repere: r, texte: propre.slice(i, i + PASSAGE_MAX) })
  return sortie
}
