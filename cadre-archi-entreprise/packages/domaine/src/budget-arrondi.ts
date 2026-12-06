// Arrondi « au plus fort reste » (UX-E04-L6, RG-AJU-06 et RG-PAR-06) : arrondit une liste de montants à un pas donné sans que la somme dérive.
// Fonction pure ; les valeurs négatives sont admises (plancher, puis un pas de plus aux plus forts restes).

const EPSILON = 1e-9

/**
 * Arrondit chaque valeur de `exacts` au multiple de `pas` (> 0) le plus proche **par le plus fort reste** : la somme du résultat vaut exactement
 * `round(Σ exacts ÷ pas) × pas`. Égalité de reste : l'ordre des valeurs. Rend un tableau de même longueur et de même ordre que `exacts`.
 */
export const repartirAuPlusFortReste = (exacts: readonly number[], pas: number): number[] => {
  const unites = exacts.map((x) => x / pas)
  const bas = unites.map((u) => Math.floor(u + EPSILON))
  const cible = Math.round(unites.reduce((a, b) => a + b, 0) + EPSILON)
  let reste = cible - bas.reduce((a, b) => a + b, 0)
  const ordre = unites
    .map((u, rang) => ({ rang, partie: u - Math.floor(u + EPSILON) }))
    .sort((a, b) => b.partie - a.partie || a.rang - b.rang)
  const sortie = [...bas]
  for (const { rang } of ordre) {
    if (reste <= 0) break
    sortie[rang] = (sortie[rang] ?? 0) + 1
    reste -= 1
  }
  const decimales = Math.max(0, Math.ceil(-Math.log10(pas) - EPSILON))
  return sortie.map((u) => Number((u * pas).toFixed(decimales)))
}
