import type { ClassementTime } from './objets/application.ts'

/** Une note de 1 à 5 est « bonne » à partir de ce seuil (hypothèse prudente de l'epic L2-E02 : le milieu de l'échelle). */
export const SEUIL_BONNE_NOTE = 3

export const estBonneNote = (note: number): boolean => note >= SEUIL_BONNE_NOTE

/**
 * Quadrant TIME d'une application d'après ses notes (spec, Écrans › 10 ; maquette 10) : adéquation fonctionnelle bonne et
 * santé technique faible → `migrate` ; bonne et saine → `invest` ; faible et faible → `eliminate` ; faible et saine → `tolerate`.
 */
export const quadrantTime = (adequationFonctionnelle: number, santeTechnique: number): ClassementTime => {
  const bonneAdequation = estBonneNote(adequationFonctionnelle)
  const saine = estBonneNote(santeTechnique)
  if (bonneAdequation) return saine ? 'invest' : 'migrate'
  return saine ? 'tolerate' : 'eliminate'
}
