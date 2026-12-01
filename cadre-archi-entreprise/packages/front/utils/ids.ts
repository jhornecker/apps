import type { TypeObjet } from '~/composables/useI18nStatut'

/** Motifs d'ID, identiques à ceux du domaine (`packages/domaine/src/id.ts`) ; le front n'importe pas le domaine. */
const MOTIFS: readonly (readonly [TypeObjet, string])[] = [
  ['initiative', 'INI-\\d{3,}'],
  ['decision', '(?:DEC|ADR)-\\d{3,}'],
  ['regle', 'REG-[A-Z]+-\\d{2,}'],
  ['gap', 'G-\\d{2,}'],
  ['enjeu', 'ENJ-\\d{2,}'],
  ['capacite', 'CAP-\\d{2,}'],
  ['application', 'APP-\\d{3,}'],
  ['instance', '(?:INS-\\d{2,}|REV-\\d{4}-\\d{2})'],
  ['nc', 'NC-\\d{3,}'],
  ['scenario', 'SCN-(?:\\d{3,}|[A-Z0-9]{1,40}(?:-[A-Z0-9]{1,40}){0,20})'],
]

const COMPLET = new RegExp(`^(?:${MOTIFS.map(([, m]) => m).join('|')})$`)
/** Un ID entier dans un texte : ni précédé ni suivi d'un caractère d'identifiant. */
const DANS_TEXTE = new RegExp(`(?<![A-Za-z0-9_-])(?:${MOTIFS.map(([, m]) => m).join('|')})(?![A-Za-z0-9_-])`, 'g')

export const estId = (texte: string): boolean => COMPLET.test(texte)

export const typeDeId = (id: string): TypeObjet | undefined => MOTIFS.find(([, m]) => new RegExp(`^${m}$`).test(id))?.[0]

/** Route de la fiche d'un objet : un seul endroit à changer quand les rubriques auront les leurs (E08). */
export const lienFiche = (id: string): string => `/fiches/${encodeURIComponent(id)}`

export type Morceau = { readonly texte: string; readonly id: boolean }

/** Découpe un texte en morceaux : les ID cités sont marqués, le reste est inchangé. */
export const decouperIds = (texte: string): readonly Morceau[] => {
  const morceaux: Morceau[] = []
  let dernier = 0
  for (const m of texte.matchAll(DANS_TEXTE)) {
    const debut = m.index ?? 0
    if (debut > dernier) morceaux.push({ texte: texte.slice(dernier, debut), id: false })
    morceaux.push({ texte: m[0], id: true })
    dernier = debut + m[0].length
  }
  if (dernier < texte.length) morceaux.push({ texte: texte.slice(dernier), id: false })
  return morceaux
}
