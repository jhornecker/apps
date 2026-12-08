import type { PassageDocument } from '@cadre/application'
import { refuser } from './refus.ts'
import { nettoyer, passages } from './texte.ts'

/**
 * Texte brut (`.txt`, UX-E13-L3) : UTF-8 strict (un fichier en latin-1 est refusé, jamais deviné), sans octet nul, caractères invisibles retirés
 * (`nettoyer`), un passage par paragraphe non vide (repère `§ 1`, `§ 2`…). Un paragraphe de plus de `PASSAGE_MAX` caractères est coupé en passages
 * du même repère. Le texte n'est pas interprété : c'est une donnée.
 */
export const lireTexteBrut = (octets: Uint8Array): PassageDocument[] => {
  if (octets.includes(0)) return refuser('format')
  let texte: string
  try {
    texte = new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    return refuser('format')
  }
  return nettoyer(texte)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p !== '')
    .flatMap((p, i) => passages(`§ ${String(i + 1)}`, p))
}
