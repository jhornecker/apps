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
export const comparerIds = (x: string, y: string): number => {
  const nx = Number(/(\d+)$/.exec(x)?.[1] ?? 0)
  const ny = Number(/(\d+)$/.exec(y)?.[1] ?? 0)
  return nx === ny ? comparerCodes(x, y) : nx - ny
}
