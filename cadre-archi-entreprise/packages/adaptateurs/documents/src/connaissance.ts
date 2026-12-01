import { COUPLES, TRANSITIONS } from '@cadre/domaine'
import type { BaseConnaissance, ExtraitConnaissance } from '@cadre/application'
import metamodeleReadme from '../../../../docs/metamodele/README.md'
import spec from '../../../../docs/spec.md'

/** Un document source de la base de connaissance : nom cité, texte markdown. */
export type SourceConnaissance = { readonly nom: string; readonly texte: string }

const MOTS_VIDES = new Set(['les', 'des', 'une', 'est', 'sont', 'que', 'qui', 'quoi', 'dans', 'pour', 'par', 'sur', 'avec', 'comment', 'quel', 'quelle', 'quels', 'quelles', 'cette', 'ces', 'son', 'ses', 'aux', 'du', 'de', 'la', 'le', 'et', 'ou', 'en', 'un', 'se', 'ce', 'sert', 'faire', 'fait', 'fonctionne', 'application', 'cadre'])

const normaliser = (s: string): string => s.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase()

const termes = (s: string): string[] => [...new Set(normaliser(s).split(/[^a-z0-9_]+/).filter((m) => m.length >= 3 && !MOTS_VIDES.has(m)))]

type Section = { readonly source: string; readonly section: string; readonly texte: string; readonly titre: string; readonly corps: string }

/** Découpe un document markdown par titres (`#` à `###`) ; chaque section garde le chemin de ses titres parents (« Écrans › 3. Initiatives »). */
export const decouperSections = (nom: string, texte: string): Section[] => {
  const sections: Section[] = []
  const pile: string[] = []
  let courant: { titre: string; chemin: string; lignes: string[] } | undefined
  const clore = (): void => {
    if (courant === undefined) return
    const corps = courant.lignes.join('\n').trim()
    if (corps !== '') sections.push({ source: nom, section: courant.chemin, texte: corps, titre: courant.titre, corps })
  }
  let code = false
  for (const ligne of texte.split(/\r?\n/)) {
    if (ligne.startsWith('```')) code = !code
    const m = code ? null : /^(#{1,3})\s+(.+)$/.exec(ligne.trimEnd())
    if (m === null) courant?.lignes.push(ligne)
    else {
      clore()
      const niveau = (m[1] as string).length
      pile.length = niveau - 1
      pile[niveau - 1] = m[2] as string
      courant = { titre: m[2] as string, chemin: pile.filter((x) => x !== undefined).join(' › '), lignes: [] }
    }
  }
  clore()
  return sections
}

/**
 * Base de connaissance « comment fonctionne l'application » : documents empaquetés **à la construction** (importés comme
 * texte, comme les prompts), jamais lus sur le disque à l'exécution. Recherche lexicale sans accents : chaque terme de la question
 * présent compte pour 1 (×3 dans le titre), plus un bonus par terme distinct ; rien ne correspond, rien n'est rendu.
 */
export class BaseConnaissanceDocs implements BaseConnaissance {
  readonly #sections: readonly (Section & { readonly normaliseTitre: string; readonly normaliseCorps: string })[]

  constructor(sources: readonly SourceConnaissance[]) {
    this.#sections = sources.flatMap((s) => decouperSections(s.nom, s.texte)).map((s) => ({ ...s, normaliseTitre: normaliser(`${s.section}`), normaliseCorps: normaliser(s.corps) }))
  }

  rechercher(question: string, limite: number): readonly ExtraitConnaissance[] {
    const mots = termes(question)
    if (mots.length === 0) return []
    const notes = this.#sections
      .map((s) => {
        let note = 0
        let distincts = 0
        for (const m of mots) {
          const dansCorps = s.normaliseCorps.split(m).length - 1
          const dansTitre = s.normaliseTitre.includes(m) ? 1 : 0
          if (dansCorps + dansTitre > 0) distincts += 1
          note += Math.min(dansCorps, 5) + dansTitre * 3
        }
        return { s, note: note + distincts * 2, distincts }
      })
      // Au moins la moitié des termes de la question doivent se retrouver : sinon la documentation ne répond pas.
      .filter((x) => x.distincts >= Math.max(1, Math.ceil(mots.length / 2)))
      .sort((a, b) => b.note - a.note)
    return notes.slice(0, limite).map(({ s }) => ({ source: s.source, section: s.section, texte: s.texte }))
  }
}

/** Le métamodèle, écrit depuis le domaine à la construction : types, cycles de vie et couples de liens autorisés. */
const metamodeleGenere = (): string =>
  [
    '# Métamodèle (généré depuis le domaine)',
    '## Cycles de vie',
    ...Object.entries(TRANSITIONS).map(([type, statuts]) => {
      const cycle = Object.entries(statuts).map(([s, vers]) => `${s} → ${(vers as readonly string[]).join(' ou ') || 'final'}`).join(' ; ')
      return `- ${type} : ${cycle}`
    }),
    '## Liens autorisés',
    ...COUPLES.map(([source, lien, cible]) => `- ${source} ${lien} ${cible}`),
  ].join('\n')

/** La base de l'application : spécification (`docs/spec.md`), métamodèle (README et domaine). */
export const creerBaseConnaissance = (): BaseConnaissance =>
  new BaseConnaissanceDocs([
    { nom: 'docs/spec.md', texte: spec },
    { nom: 'docs/metamodele/README.md', texte: metamodeleReadme },
    { nom: 'métamodèle (domaine)', texte: metamodeleGenere() },
  ])
