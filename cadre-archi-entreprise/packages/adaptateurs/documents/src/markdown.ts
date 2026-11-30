import type { PassageDocument } from '@cadre/application'
import { refuser } from './refus.ts'
import { passages } from './texte.ts'

const DEBUT_TITRE = /^#{1,6}(?=\s)/

/**
 * Texte du titre d'une ligne `# Titre` (1 à 6 dièses, dièses de fermeture ignorés), sinon `undefined`. Sans expression à
 * retour sur trace : une ligne de plusieurs centaines de milliers d'espaces ou de dièses reste en temps linéaire.
 */
const titreDe = (ligne: string): string | undefined => {
  const debut = DEBUT_TITRE.exec(ligne)
  if (debut === null) return undefined
  let fin = ligne.trimEnd().length
  while (fin > debut[0].length && ligne[fin - 1] === '#') fin -= 1
  const titre = ligne.slice(debut[0].length, fin).trim()
  return titre === '' ? undefined : titre
}

/** Markdown : UTF-8 strict, sans octet nul ; un passage par titre (repère `§ <titre>`, `début` avant le premier). Le texte n'est pas rendu ici. */
export const lireMarkdown = (octets: Uint8Array): PassageDocument[] => {
  if (octets.includes(0)) return refuser('format')
  let texte: string
  try {
    texte = new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    return refuser('format')
  }
  const sortie: PassageDocument[] = []
  let repere = 'début'
  let lignes: string[] = []
  const clore = (): void => {
    sortie.push(...passages(repere, lignes.join('\n')))
    lignes = []
  }
  for (const ligne of texte.split(/\r?\n/)) {
    const titre = titreDe(ligne)
    if (titre !== undefined) {
      clore()
      repere = `§ ${titre}`
    }
    lignes.push(ligne)
  }
  clore()
  return sortie
}
