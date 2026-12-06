import { describe, expect, it } from 'vitest'
import { teintePortefeuille } from '~/utils/roadmap'

/** Table partagée avec `packages/domaine/tests/budget-roadmap-infobulle.test.ts` (le front n'importe pas le domaine) : la même règle des deux côtés (L6-6). */
describe('teinte d\'un portefeuille (grille et Roadmap simplifiée)', () => {
  const codes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  const attendu = [['a', 1], ['b', 2], ['c', 3], ['f', 6], ['g', 1], ['h', 2], ['inconnu', 0]] as const
  it.each(attendu)('rang de %s : teinte %i', (code, teinte) => expect(teintePortefeuille(codes, code)).toBe(teinte))
})
