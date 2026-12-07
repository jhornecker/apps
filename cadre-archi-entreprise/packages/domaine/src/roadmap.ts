/**
 * Roadmap : teinte d'un code d'après son rang dans une liste ordonnée. Les lectures de la Roadmap par portefeuille ou priorité
 * (`roadmap-lecture.ts`, `application/requetes/roadmap-vues.ts`) et celles de la campagne budgétaire la partagent.
 */

/** Teinte (1 à `nb`) d'un code d'après son rang dans une liste ordonnée (origines, portefeuilles) ; 0 : inconnu. Les écrans et l'export la partagent. */
export const teinteDeRang = (codes: readonly string[], code: string | null | undefined, nb = 6): number => {
  const rang = code === null || code === undefined ? -1 : codes.indexOf(code)
  return rang < 0 ? 0 : (rang % nb) + 1
}
