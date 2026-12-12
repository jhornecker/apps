import { normaliserDomaine } from '../spawner.ts'

/** Adresse de courriel simple : un seul `@`, partie locale sans espace ni caractère de contrôle. */
const MOTIF_ADRESSE = /^[^\s@<>()[\]\\,;:"']{1,64}@[^\s@]{3,253}$/

/** Normalise une adresse (minuscules, domaine IDN en punycode) ; `undefined` si elle est invalide. */
export const normaliserAdresse = (brut: string): string | undefined => {
  const t = brut.trim().toLowerCase()
  if (t.length > 254 || !MOTIF_ADRESSE.test(t)) return undefined
  const [local = '', domaine = ''] = t.split('@')
  const d = normaliserDomaine(domaine)
  return d === undefined ? undefined : `${local}@${d}`
}

/**
 * Règle du LLD § 2.4 bis : une adresse est admise si son domaine est EXACTEMENT l'un des domaines du client ou un de ses
 * sous-domaines (`x@it.acme.exemple` pour `acme.exemple`) ; jamais un domaine qui ne fait que finir par le même texte
 * (`x@pasacme.exemple`).
 */
export const adresseDansDomaines = (adresse: string, domaines: readonly string[]): boolean => {
  const a = normaliserAdresse(adresse)
  if (a === undefined) return false
  const domaine = a.slice(a.indexOf('@') + 1)
  return domaines.some((d) => domaine === d || domaine.endsWith(`.${d}`))
}
