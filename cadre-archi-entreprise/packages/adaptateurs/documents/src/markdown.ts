import type { PassageDocument } from '@cadre/application'
import { refuser } from './refus.ts'
import { passages } from './texte.ts'

const TITRE = /^#{1,6}\s+(.+?)\s*#*\s*$/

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
    const titre = TITRE.exec(ligne)?.[1]
    if (titre !== undefined) {
      clore()
      repere = `§ ${titre}`
    }
    lignes.push(ligne)
  }
  clore()
  return sortie
}
