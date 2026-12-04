const enSnake = (cle: string): string => cle.replaceAll(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const enCamel = (cle: string): string => cle.replaceAll(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())

/** Clés dont le contenu est un dictionnaire indexé par des codes neutres (`securite_data`) : ses clés ne sont jamais converties. */
const CLES_OPAQUES: ReadonlySet<string> = new Set(['transversesPct', 'transverses_pct'])

const convertir = (valeur: unknown, f: (cle: string) => string): unknown => {
  if (Array.isArray(valeur)) return valeur.map((v) => convertir(v, f))
  if (valeur !== null && typeof valeur === 'object') {
    return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [f(k), CLES_OPAQUES.has(k) ? v : convertir(v, f)]))
  }
  return valeur
}

/** `creeLe` → `cree_le`, récursivement, sur les clés seulement. */
export const versSnakeCase = (valeur: unknown): unknown => convertir(valeur, enSnake)
/** `cree_le` → `creeLe`, récursivement, sur les clés seulement. */
export const versCamelCase = (valeur: unknown): unknown => convertir(valeur, enCamel)
