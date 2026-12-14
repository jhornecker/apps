// Les lectures portent les trimestres en code (`2027-T3`) ; le modèle les recopiait tels quels dans ses réponses (revue du porteur, 14 décembre 2026).
// Les tools rendent donc les trimestres comme l'écran les écrit (`T3 2027`), et acceptent cette forme dans les critères de `chercher`.
// Seule une valeur qui est exactement un trimestre change : un identifiant (`EXE-2027-T1`) ou une phrase qui cite un code reste intacte.

const TRIMESTRE_CODE = /"(\d{4})-T([1-4])"/g
const TRIMESTRE_LU = /^T([1-4])\s+(\d{4})$/i

/** Texte JSON d'un résultat de tool : chaque valeur `"AAAA-Tn"` devient `"Tn AAAA"`. */
export const trimestresLisibles = (texte: string): string => texte.replace(TRIMESTRE_CODE, '"T$2 $1"')

/** Arguments d'un tool : une valeur `Tn AAAA` (celle que le modèle a lue) redevient le code `AAAA-Tn` que l'API compare. */
export const trimestresEnCode = (valeur: unknown): unknown => {
  if (typeof valeur === 'string') {
    const m = TRIMESTRE_LU.exec(valeur.trim())
    return m === null ? valeur : `${m[2] ?? ''}-T${m[1] ?? ''}`
  }
  if (Array.isArray(valeur)) return valeur.map(trimestresEnCode)
  if (typeof valeur === 'object' && valeur !== null) return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, trimestresEnCode(v)]))
  return valeur
}
