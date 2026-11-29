import MarkdownIt from 'markdown-it'
import sanitizeHtml from 'sanitize-html'
import { decouperIds, lienFiche } from '~/utils/ids'

/**
 * Rendu markdown assaini (securite.md) : `markdown-it` en `html: false` (le HTML brut est échappé), puis liste blanche
 * `sanitize-html`. Les ID cités deviennent des liens vers leur fiche. Le résultat est le seul contenu autorisé dans un `v-html`.
 */
const md = new MarkdownIt({ html: false, linkify: false, typographer: false, breaks: false })

type Jeton = InstanceType<typeof md.core.State>['tokens'][number]

/** Règle de coeur : dans les textes (hors liens et code), chaque ID cité devient un lien relatif vers sa fiche. */
md.core.ruler.push('ids_cites', (state) => {
  for (const bloc of state.tokens) {
    if (bloc.type !== 'inline' || bloc.children === null) continue
    const enfants: Jeton[] = []
    let dansLien = 0
    for (const j of bloc.children) {
      if (j.type === 'link_open') dansLien++
      if (j.type === 'link_close') dansLien--
      if (j.type !== 'text' || dansLien > 0) {
        enfants.push(j)
        continue
      }
      for (const m of decouperIds(j.content)) {
        if (!m.id) {
          const t = new state.Token('text', '', 0)
          t.content = m.texte
          enfants.push(t)
          continue
        }
        const ouvre = new state.Token('link_open', 'a', 1)
        ouvre.attrs = [['href', lienFiche(m.texte)]]
        const t = new state.Token('text', '', 0)
        t.content = m.texte
        enfants.push(ouvre, t, new state.Token('link_close', 'a', -1))
      }
    }
    bloc.children = enfants
  }
})

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'em', 'strong', 's', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'rel', 'title'] },
  // Relatif (fiches) et https seulement : ni javascript:, ni data:, ni http: en clair.
  allowedSchemes: ['https', 'mailto'],
  allowProtocolRelative: false,
  transformTags: { a: (tag, attribs) => ({ tagName: tag, attribs: { ...attribs, rel: 'noopener noreferrer' } }) },
}

/** Chemin relatif sûr : commence par un seul `/` (jamais `//`, qui serait un lien vers un autre site). */
const relatifSur = (href: string): boolean => href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')

export const rendreMarkdown = (source: string): string => {
  const brut = md.render(source)
  return sanitizeHtml(brut, {
    ...OPTIONS,
    exclusiveFilter: (f) => f.tag === 'a' && f.attribs['href'] !== undefined && !/^(https:|mailto:)/i.test(f.attribs['href']) && !relatifSur(f.attribs['href']),
  })
}
