import { refuser } from './refus.ts'

const ENTITES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Seules les cinq entités prédéfinies et les références numériques sont décodées : aucune entité déclarée n'est jamais développée. */
export const decoder = (s: string): string =>
  s.replaceAll(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-z]+);/g, (m, e: string) => {
    if (e.startsWith('#')) {
      const n = e[1] === 'x' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1))
      return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : ''
    }
    return ENTITES[e] ?? m
  })

/** Un XML avec DOCTYPE ou déclaration d'entité est refusé (XXE, « milliard de rires ») : aucune expansion n'existe ici. */
export const verifierSansDoctype = (xml: string): void => {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) refuser('structure')
}

/** Texte des éléments `<balise>texte</balise>` d'un paragraphe, dans l'ordre (balise sans préfixe d'espace de noms : `a:t`, `w:t`). */
export const textesDe = (xml: string, balise: string): string[] =>
  Array.from(xml.matchAll(new RegExp(String.raw`<${balise}(?:\s[^>]*)?>([^<]*)</${balise}>`, 'g')), (m) => decoder(m[1] ?? ''))
