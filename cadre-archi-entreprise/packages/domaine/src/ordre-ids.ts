/**
 * Ordre binaire (unités UTF-16), celui de `sort()` sans comparateur, écrit explicitement : pour des codes, identifiants et dates ISO,
 * où l'ordre doit rester stable d'une locale à l'autre. Pour un libellé affiché, préférer `localeCompare(…, 'fr')`.
 */
export const comparerCodes = (x: string, y: string): number => {
  if (x < y) return -1
  if (x > y) return 1
  return 0
}

/** Ordre numérique des ID d'initiative (`INI-009` avant `INI-010`), puis lexical. */
/** Numéro final d'un identifiant (`INI-012` → 12, `IMP-2027-3` → 3), 0 s'il ne finit pas par des chiffres. Lecture linéaire, sans regex. */
export const numeroFinal = (id: string): number => {
  let debut = id.length
  while (debut > 0 && id.charCodeAt(debut - 1) >= 48 && id.charCodeAt(debut - 1) <= 57) debut -= 1
  return debut === id.length ? 0 : Number(id.slice(debut))
}

export const comparerIds = (x: string, y: string): number => {
  const nx = numeroFinal(x)
  const ny = numeroFinal(y)
  return nx === ny ? comparerCodes(x, y) : nx - ny
}
