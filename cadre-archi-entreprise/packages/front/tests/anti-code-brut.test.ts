// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { messages } from '~/i18n/messages'

// Un libellé affiché ne doit jamais être un code brut : clé de traduction
// (« budget.snapshot.titre »), identifiant technique (« lot_hors_perimetre »)
// ou nom de champ (« retenueSante »).
const CODE_BRUT = [
  /^[a-z][a-z0-9]*(\.[a-z][a-z0-9_]*)+$/, // clé pointée
  /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/, // snake_case
  /^[a-z]+([A-Z][a-z0-9]+)+$/, // camelCase
]

// Noms propres de sources externes, légitimes à l'écran.
const AUTORISES = new Set(['endoflife.date'])

const valeurs = (noeud: unknown, chemin: string): Array<[string, string]> => {
  if (typeof noeud === 'string') return [[chemin, noeud]]
  if (typeof noeud !== 'object' || noeud === null) return []
  return Object.entries(noeud).flatMap(([cle, v]) => valeurs(v, chemin === '' ? cle : `${chemin}.${cle}`))
}

describe('aucun code brut à l\'écran', () => {
  it('aucun libellé français n\'est un code technique ou une clé de traduction', () => {
    const fautifs = valeurs(messages['fr'], '')
      .filter(([, texte]) => !AUTORISES.has(texte.trim()) && CODE_BRUT.some((motif) => motif.test(texte.trim())))
      .map(([chemin, texte]) => `${chemin} = ${texte}`)
    expect(fautifs).toEqual([])
  })

  it('aucun libellé français ne laisse un terme abandonné du jargon', () => {
    const interdits = /\b(WSJF|snapshots?|jurisprudence|staffing|ADR)\b/i
    const fautifs = valeurs(messages['fr'], '')
      .filter(([, texte]) => interdits.test(texte.replace(/\{[^}]*\}/g, '')))
      .map(([chemin, texte]) => `${chemin} = ${texte}`)
    expect(fautifs).toEqual([])
  })
})
