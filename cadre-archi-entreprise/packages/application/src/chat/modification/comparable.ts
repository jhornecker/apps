/** Texte comparable : minuscules, sans accents, ponctuation et soulignés en espaces. */
export const comparable = (texte: string): string =>
  texte.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/[^a-z0-9]+/g, ' ').trim()
