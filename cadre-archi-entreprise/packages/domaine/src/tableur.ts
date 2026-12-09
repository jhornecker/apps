/** Neutralise une cellule texte qui commencerait comme une formule (`=`, `+`, `-`, `@`, tabulation) : l'export ne porte jamais de formule. */
export const textePourTableur = (texte: string): string => (/^[=+\-@\t\r]/.test(texte) ? `'${texte}` : texte)
