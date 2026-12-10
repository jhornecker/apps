import type { Cellule, EcrivainCsv as EcrivainCsvPort } from '@cadre/application'

/** Un texte qui commencerait par = + - @ (ou tabulation, retour chariot) serait lu comme une formule par un tableur : il est préfixé d'une apostrophe. */
const INJECTABLE = /^[=+\-@\t\r]/

const champ = (v: Cellule): string => {
  if (v === null) return ''
  const texte = typeof v === 'string' ? (INJECTABLE.test(v) ? `'${v}` : v) : String(v)
  return /[";\n\r]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte
}

/**
 * Écrivain csv (export de la liste, LLD initiative-enjeu-tags § 2.5) : séparateur « ; », fins de ligne CRLF, UTF-8 avec BOM (lisible par Excel). Valeurs seulement ;
 * le texte « injectable » est neutralisé, comme dans le classeur xlsx. Un nombre est écrit tel quel (jamais préfixé : un nombre négatif n'est pas du texte).
 */
export class EcrivainCsv implements EcrivainCsvPort {
  ecrire(lignes: ReadonlyArray<readonly Cellule[]>): Uint8Array {
    return new TextEncoder().encode(`\uFEFF${lignes.map((l) => l.map(champ).join(';')).join('\r\n')}\r\n`)
  }
}
