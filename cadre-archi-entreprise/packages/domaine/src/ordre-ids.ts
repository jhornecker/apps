const comparer = (x: string, y: string): number => {
  if (x < y) return -1
  if (x > y) return 1
  return 0
}

/** Ordre numérique des ID d'initiative (`INI-009` avant `INI-010`), puis lexical. */
export const comparerIds = (x: string, y: string): number => {
  const nx = Number(/(\d+)$/.exec(x)?.[1] ?? 0)
  const ny = Number(/(\d+)$/.exec(y)?.[1] ?? 0)
  return nx === ny ? comparer(x, y) : nx - ny
}
