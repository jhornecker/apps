// Arrondi « au plus fort reste » (UX-E04-L6, RG-AJU-06 et RG-PAR-06) : arrondit une liste de montants à un pas donné sans que la somme dérive.
// Fonction pure ; les valeurs négatives sont admises (plancher, puis un pas de plus aux plus forts restes).

const EPSILON = 1e-9

/** Arrondit `v` au multiple de `pas` le plus proche (le demi monte), sans bruit de virgule flottante. */
export const arrondirAuPas = (v: number, pas: number): number => {
  const decimales = Math.max(0, Math.ceil(-Math.log10(pas) - EPSILON))
  return Number((Math.floor(v / pas + 0.5 + EPSILON) * pas).toFixed(decimales))
}

/**
 * Arrondit chaque valeur de `exacts` au multiple de `pas` (> 0) le plus proche **par le plus fort reste** : la somme du résultat vaut exactement `cible`,
 * par défaut `round(Σ exacts ÷ pas) × pas`. `cible` (multiple de `pas`) sert à l'arrondi hiérarchique : les lignes d'un groupe tombent sur la valeur déjà
 * arrondie du groupe. Égalité de reste : l'ordre des valeurs. Rend un tableau de même longueur et de même ordre que `exacts`.
 */
export const repartirAuPlusFortReste = (exacts: readonly number[], pas: number, cible?: number): number[] => {
  const unites = exacts.map((x) => x / pas)
  const bas = unites.map((u) => Math.floor(u + EPSILON))
  const objectif = cible === undefined ? Math.round(unites.reduce((a, b) => a + b, 0) + EPSILON) : Math.round(cible / pas)
  let reste = objectif - bas.reduce((a, b) => a + b, 0)
  const parties = unites.map((u, rang) => ({ rang, partie: u - Math.floor(u + EPSILON) }))
  const sortie = [...bas]
  if (reste > 0) {
    const ordre = parties.toSorted((a, b) => b.partie - a.partie || a.rang - b.rang)
    for (let n = 0; reste > 0 && ordre.length > 0; n++, reste--) {
      const rang = ordre[n % ordre.length]?.rang ?? 0
      sortie[rang] = (sortie[rang] ?? 0) + 1
    }
  } else if (reste < 0) {
    const ordre = parties.toSorted((a, b) => a.partie - b.partie || b.rang - a.rang)
    for (let n = 0; reste < 0 && ordre.length > 0; n++, reste++) {
      const rang = ordre[n % ordre.length]?.rang ?? 0
      sortie[rang] = (sortie[rang] ?? 0) - 1
    }
  }
  const decimales = Math.max(0, Math.ceil(-Math.log10(pas) - EPSILON))
  return sortie.map((u) => Number((u * pas).toFixed(decimales)))
}
