import type { TypeObjet } from '~/composables/useI18nStatut'

/** Motifs d'ID, identiques à ceux du domaine (`packages/domaine/src/id.ts`) ; le front n'importe pas le domaine. */
const MOTIFS: readonly (readonly [TypeObjet, string])[] = [
  ['initiative', String.raw`INI-\d{3,}`],
  ['decision', String.raw`(?:DEC|ADR)-\d{3,}`],
  ['regle', String.raw`REG-[A-Z]+-\d{2,}`],
  ['gap', String.raw`G-\d{2,}`],
  ['enjeu', String.raw`ENJ-\d{2,}`],
  ['capacite', String.raw`CAP-\d{2,}`],
  ['application', String.raw`APP-\d{3,}`],
  ['instance', String.raw`(?:INS-\d{2,}|REV-\d{4}-\d{2})`],
  ['nc', String.raw`NC-\d{3,}`],
  ['technologie', String.raw`TEC-\d{3,}`],
  ['donnee_maitre', String.raw`DM-\d{2,}`],
]

/** Une idée (UX-E17) a son écran mais pas de statut d'objet : hors `MOTIFS`, qui alimente les tables par type. */
const MOTIF_IDEE = String.raw`IDE-\d{3,}`
const TOUS = [...MOTIFS.map(([, m]) => m), MOTIF_IDEE].join('|')
const COMPLET = new RegExp(`^(?:${TOUS})$`)
/** Un ID entier dans un texte : ni précédé ni suivi d'un caractère d'identifiant. */
const DANS_TEXTE = new RegExp(`(?<![A-Za-z0-9_-])(?:${TOUS})(?![A-Za-z0-9_-])`, 'g')

export const estId = (texte: string): boolean => COMPLET.test(texte)

export const typeDeId = (id: string): TypeObjet | undefined => MOTIFS.find(([, m]) => new RegExp(`^${m}$`).test(id))?.[0]

/** Route de la fiche d'un objet : un seul endroit à changer quand les rubriques auront les leurs (E08). */
export const lienFiche = (id: string): string =>
  id.startsWith('TEC-') ? `/technologies?tec=${encodeURIComponent(id)}` : id.startsWith('IDE-') ? `/idees/${encodeURIComponent(id)}` : id.startsWith('DM-') ? `/donnees-maitres/${encodeURIComponent(id)}` : `/fiches/${encodeURIComponent(id)}`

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
