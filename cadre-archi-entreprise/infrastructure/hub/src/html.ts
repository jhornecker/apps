/**
 * Gabarits HTML à échappement automatique : toute valeur interpolée est échappée, sauf un `Brut` (fragment déjà construit
 * par ce même module). Aucun `innerHTML`, aucun script : les pages sont rendues côté serveur (CSP `default-src 'self'`).
 */

export class Brut {
  readonly texte: string
  constructor(texte: string) {
    this.texte = texte
  }
  toString(): string {
    return this.texte
  }
}

const REMPLACEMENTS: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export const echapper = (valeur: unknown): string => String(valeur).replace(/[&<>"']/g, (c) => REMPLACEMENTS[c] ?? c)

export type Fragment = Brut | string | number | boolean | null | undefined | readonly Fragment[]

const rendre = (v: Fragment): string => {
  if (v === null || v === undefined || v === false) return ''
  if (v instanceof Brut) return v.texte
  if (Array.isArray(v)) return (v as readonly Fragment[]).map(rendre).join('')
  return echapper(v)
}

/** `h\`<p>${donnee}</p>\`` : la donnée est échappée ; un autre `h\`...\`` imbriqué est conservé tel quel. */
export const h = (morceaux: TemplateStringsArray, ...valeurs: readonly Fragment[]): Brut => {
  let sortie = ''
  morceaux.forEach((m, i) => {
    sortie += m
    if (i < valeurs.length) sortie += rendre(valeurs[i] as Fragment)
  })
  return new Brut(sortie)
}

export const brut = (texte: string): Brut => new Brut(texte)
export const vide: Brut = new Brut('')
export const enTexte = (f: Fragment): string => rendre(f)
