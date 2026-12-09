import { z } from 'zod'

// Vue « Coût × valeur » de l'étape Arbitrer (UX-E08-F04, LLD `docs/lld/UX-E08-F04.md`) : médiane basse des coûts, quadrant d'une initiative, effectifs.
// Fonctions pures ; la valeur est celle de `niveauValeur` (au dixième), le coût le coût total en euros. Le front ne fait que la géométrie.

/** Seuil de la valeur forte, sur 5 (porteur, EPIC Q4) : valeur ≥ 3. */
export const SEUIL_VALEUR = 3

export const QuadrantCoutValeur = z.enum(['quick_wins', 'projets_majeurs', 'petits_gains', 'a_questionner'])
export type QuadrantCoutValeur = z.infer<typeof QuadrantCoutValeur>

/** RG-CXV-07 : médiane basse (pour un nombre pair, la plus petite des deux valeurs du milieu) : toujours le coût d'une initiative affichée ; nulle sans coût. */
export const medianeBasse = (couts: readonly number[]): number | null => {
  const tries = couts.toSorted((a, b) => a - b)
  return tries[Math.floor((tries.length - 1) / 2)] ?? null
}

/** RG-CXV-06 : valeur ≥ 3 = forte, coût ≤ médiane = bas. */
export const quadrantCoutValeur = (valeur: number, cout: number, mediane: number): QuadrantCoutValeur => {
  const forte = valeur >= SEUIL_VALEUR
  const bas = cout <= mediane
  if (forte) return bas ? 'quick_wins' : 'projets_majeurs'
  return bas ? 'petits_gains' : 'a_questionner'
}

/** Effectif de chaque quadrant (un nom de quadrant porte son effectif, RG-CXV-06), zéro compris. */
export const effectifsQuadrants = (quadrants: readonly QuadrantCoutValeur[]): Record<QuadrantCoutValeur, number> => {
  const effectifs: Record<QuadrantCoutValeur, number> = { quick_wins: 0, projets_majeurs: 0, petits_gains: 0, a_questionner: 0 }
  for (const q of quadrants) effectifs[q] += 1
  return effectifs
}
