const enSnake = (cle: string): string => cle.replaceAll(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const enCamel = (cle: string): string => cle.replaceAll(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())

/** Clés dont le contenu est un dictionnaire indexé par des codes neutres (`securite_data`) : ses clés ne sont jamais converties. */
const CLES_OPAQUES: ReadonlySet<string> = new Set(['transversesPct', 'transverses_pct'])

/** Photo des TJM d'un exercice (`tjm_fige`) : ses dictionnaires `portefeuilles` et `equipes` sont indexés par des codes (leurs valeurs n'ont que des clés d'un seul mot). */
const CLES_PHOTO_TJM: ReadonlySet<string> = new Set(['tjmFige', 'tjm_fige'])
const CLES_OPAQUES_PHOTO_TJM: ReadonlySet<string> = new Set(['portefeuilles', 'equipes'])

const convertir = (valeur: unknown, f: (cle: string) => string, opaques: ReadonlySet<string> = CLES_OPAQUES): unknown => {
  if (Array.isArray(valeur)) return valeur.map((v) => convertir(v, f, opaques))
  if (valeur !== null && typeof valeur === 'object') {
    return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [f(k), opaques.has(k) ? v : convertir(v, f, CLES_PHOTO_TJM.has(k) ? CLES_OPAQUES_PHOTO_TJM : CLES_OPAQUES)]))
  }
  return valeur
}

/** `creeLe` → `cree_le`, récursivement, sur les clés seulement. */
export const versSnakeCase = (valeur: unknown): unknown => convertir(valeur, enSnake)
/** `cree_le` → `creeLe`, récursivement, sur les clés seulement. */
export const versCamelCase = (valeur: unknown): unknown => convertir(valeur, enCamel)
