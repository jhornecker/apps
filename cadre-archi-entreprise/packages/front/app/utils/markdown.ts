import MarkdownIt from 'markdown-it'
import sanitizeHtml from 'sanitize-html'
import { decouperIds, lienFiche } from '~/utils/ids'

/**
 * Rendu markdown assaini (securite.md) : `markdown-it` en `html: false` (le HTML brut est échappé), puis liste blanche
 * `sanitize-html`. Les ID cités deviennent des liens vers leur fiche. Le résultat est le seul contenu autorisé dans un `v-html`.
 */
const md = new MarkdownIt({ html: false, linkify: false, typographer: false, breaks: false })

type EtatCoeur = InstanceType<typeof md.core.State>
type Jeton = EtatCoeur['tokens'][number]

const texteBrut = (state: EtatCoeur, contenu: string): Jeton => {
  const t = new state.Token('text', '', 0)
  t.content = contenu
  return t
}

/** Remplace un texte par ses morceaux : le texte brut, et un lien vers la fiche pour chaque ID cité. */
const jetonsDuTexte = (state: EtatCoeur, contenu: string): Jeton[] =>
  decouperIds(contenu).flatMap((m): Jeton[] => {
    if (!m.id) return [texteBrut(state, m.texte)]
    const ouvre = new state.Token('link_open', 'a', 1)
    ouvre.attrs = [['href', lienFiche(m.texte)]]
    return [ouvre, texteBrut(state, m.texte), new state.Token('link_close', 'a', -1)]
  })

const enfantsAvecIds = (state: EtatCoeur, enfants: readonly Jeton[]): Jeton[] => {
  const sortie: Jeton[] = []
  let dansLien = 0
  for (const j of enfants) {
    if (j.type === 'link_open') dansLien++
    if (j.type === 'link_close') dansLien--
    if (j.type !== 'text' || dansLien > 0) sortie.push(j)
    else sortie.push(...jetonsDuTexte(state, j.content))
  }
  return sortie
}

/** Règle de coeur : dans les textes (hors liens et code), chaque ID cité devient un lien relatif vers sa fiche. */
md.core.ruler.push('ids_cites', (state) => {
  for (const bloc of state.tokens) {
    if (bloc.type === 'inline' && bloc.children !== null) bloc.children = enfantsAvecIds(state, bloc.children)
  }
})

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'em', 'strong', 's', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'rel'] },
  // Relatif (fiches) et https seulement : ni javascript:, ni data:, ni http: en clair.
  allowedSchemes: ['https'],
  allowProtocolRelative: false,
  // Lien refusé : on garde le texte rédigé (l'élément devient un `span`, hors liste blanche, donc retiré sans son contenu perdu).
  transformTags: {
    a: (tag, attribs): sanitizeHtml.Tag => {
      const href = attribs['href'] ?? ''
      const attributs: Record<string, string> = autorise(href) ? { href, rel: 'noopener noreferrer' } : {}
      return { tagName: autorise(href) ? tag : 'span', attribs: attributs }
    },
  },
}

/** Seuls sont permis : une fiche (`/fiches/<ID>`, écrite par la règle des ID) et un site en https. Le reste (autre chemin, mailto, ancre…) perd son lien. */
const FICHE = /^\/fiches\/[A-Za-z0-9%-]+$/
const autorise = (href: string): boolean => FICHE.test(href) || /^https:\/\/[^\s\\]+$/i.test(href)

export const rendreMarkdown = (source: string): string => {
  const brut = md.render(source)
  return sanitizeHtml(brut, OPTIONS)
}
