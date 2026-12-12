/** Analyseur XML minimal pour le sous-ensemble OOXML lu ici. Refuse DOCTYPE et entités : aucune expansion, donc pas d'XXE. */
export type Element = { readonly nom: string; readonly attrs: Readonly<Record<string, string>>; readonly enfants: Element[]; texte: string }

export class ErreurXml extends Error {}

const PROFONDEUR_MAX = 64
/** Une partie XML légitime reste loin de ces bornes ; au-delà, l'arbre mémoire exploserait. */
const ELEMENTS_MAX = 600_000
const BALISE_MAX = 8192
const ENTITES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

export const decoder = (s: string): string =>
  s.replaceAll(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-z]+);/g, (m, e: string) => {
    if (e.startsWith('#')) {
      const n = e[1] === 'x' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1))
      return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : ''
    }
    return ENTITES[e] ?? m
  })

const local = (nom: string): string => nom.slice(nom.indexOf(':') + 1)

/** Attributs d'une balise, par balayage linéaire (pas de motif à retour arrière). */
const lireAttributs = (corps: string): Record<string, string> => {
  const attrs: Record<string, string> = {}
  let i = 0
  while (i < corps.length) {
    const eg = corps.indexOf('=', i)
    if (eg === -1) break
    const nom = corps.slice(i, eg).trim()
    let d = eg + 1
    while (d < corps.length && /\s/.test(corps[d] as string)) d++
    const quote = corps[d]
    if (quote !== '"' && quote !== "'") throw new ErreurXml('attribut')
    const f = corps.indexOf(quote, d + 1)
    if (f === -1 || !/^[\w:.-]+$/.test(nom)) throw new ErreurXml('attribut')
    attrs[local(nom)] = decoder(corps.slice(d + 1, f))
    i = f + 1
  }
  return attrs
}

/** Indice du marqueur de fin d'une section (commentaire, CDATA, instruction) ; erreur `code` si elle n'est pas fermée. */
const finDeSection = (xml: string, marque: string, depart: number, code: string): number => {
  const fin = xml.indexOf(marque, depart)
  if (fin === -1) throw new ErreurXml(code)
  return fin
}

const lireFermeture = (xml: string, lt: number, pile: Element[], courant: Element): number => {
  const fin = xml.indexOf('>', lt + 2)
  if (fin === -1 || pile.length < 2) throw new ErreurXml('fermeture')
  if (local(xml.slice(lt + 2, fin).trim()) !== courant.nom) throw new ErreurXml('imbrication')
  pile.pop()
  return fin + 1
}

const lireOuverture = (xml: string, lt: number, pile: Element[], courant: Element, compteur: { elements: number }): number => {
  const fin = xml.indexOf('>', lt + 1)
  if (fin === -1) throw new ErreurXml('ouverture')
  if (fin - lt > BALISE_MAX) throw new ErreurXml('balise')
  let corps = xml.slice(lt + 1, fin)
  const auto = corps.endsWith('/')
  if (auto) corps = corps.slice(0, -1)
  const espace = corps.search(/\s/)
  const nom = local(espace === -1 ? corps : corps.slice(0, espace))
  if (nom === '') throw new ErreurXml('nom')
  const attrs = espace === -1 ? {} : lireAttributs(corps.slice(espace))
  const element: Element = { nom, attrs, enfants: [], texte: '' }
  if (++compteur.elements > ELEMENTS_MAX) throw new ErreurXml('elements')
  courant.enfants.push(element)
  if (!auto) {
    if (pile.length >= PROFONDEUR_MAX) throw new ErreurXml('profondeur')
    pile.push(element)
  }
  return fin + 1
}

/** Lit la balise ou la section qui commence en `lt` ; retourne l'indice suivant. */
const lireBalise = (xml: string, lt: number, pile: Element[], courant: Element, compteur: { elements: number }): number => {
  if (xml.startsWith('<!--', lt)) return finDeSection(xml, '-->', lt + 4, 'commentaire') + 3
  if (xml.startsWith('<![CDATA[', lt)) {
    const fin = finDeSection(xml, ']]>', lt + 9, 'cdata')
    courant.texte += xml.slice(lt + 9, fin)
    return fin + 3
  }
  if (xml.startsWith('<?', lt)) return finDeSection(xml, '?>', lt + 2, 'instruction') + 2
  if (xml.startsWith('</', lt)) return lireFermeture(xml, lt, pile, courant)
  return lireOuverture(xml, lt, pile, courant, compteur)
}

export const analyserXml = (xml: string): Element => {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new ErreurXml('doctype')
  const racine: Element = { nom: '#racine', attrs: {}, enfants: [], texte: '' }
  const pile: Element[] = [racine]
  const compteur = { elements: 0 }
  let i = 0
  while (i < xml.length) {
    const lt = xml.indexOf('<', i)
    const courant = pile.at(-1) as Element
    if (lt === -1) break
    if (lt > i) courant.texte += decoder(xml.slice(i, lt))
    i = lireBalise(xml, lt, pile, courant, compteur)
  }
  if (pile.length !== 1) throw new ErreurXml('non_ferme')
  const premier = racine.enfants[0]
  if (premier === undefined) throw new ErreurXml('vide')
  return premier
}

export const enfants = (e: Element, nom: string): Element[] => e.enfants.filter((x) => x.nom === nom)
export const premier = (e: Element, nom: string): Element | undefined => e.enfants.find((x) => x.nom === nom)

/** Échappe du texte pour l'écriture (caractères interdits en XML 1.0 retirés). */
const interdit = (c: string): boolean => {
  const n = (c.codePointAt(0) as number)
  return n < 9 || n === 11 || n === 12 || (n >= 14 && n <= 31) || n === 0xfffe || n === 0xffff
}

export const echapper = (s: string): string =>
  [...s]
    .filter((c) => !interdit(c))
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** Lettres de colonne d'un indice base 0 : 0 → A, 26 → AA. */
export const lettres = (i: number): string => {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCodePoint(65 + ((n - 1) % 26)) + s
  return s
}

