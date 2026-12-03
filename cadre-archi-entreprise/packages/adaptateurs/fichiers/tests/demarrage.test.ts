import { Initiative } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { INITIATIVE } from '../../../domaine/tests/fixtures/exemples.ts'
import { analyser, serialiser } from '../src/format.ts'

// UX-E03-F08 : `demarrage` est omis du fichier tant qu'il est vide, écrit et relu quand il est renseigné ; aucune migration.
const base = { ...INITIATIVE, liens: [] }

describe('demarrage dans les fichiers', () => {
  it('omis tant qu’il est vide', () => {
    expect(serialiser(Initiative.parse(base))).not.toContain('demarrage')
  })
  it('écrit puis relu : trimestre absolu et année suivante', () => {
    for (const valeur of ['2026-T2', 'annee_suivante']) {
      const texte = serialiser(Initiative.parse({ ...base, demarrage: valeur }))
      expect(texte).toContain(`demarrage: ${valeur}`)
      const relu = analyser(texte)
      expect(relu.ok && relu.valeur.type === 'initiative' && relu.valeur.demarrage).toBe(valeur)
    }
  })
  it('un fichier d’avant, sans la clé, se relit avec un démarrage nul', () => {
    const relu = analyser(serialiser(Initiative.parse(base)))
    expect(relu.ok && relu.valeur.type === 'initiative' && relu.valeur.demarrage).toBeNull()
  })
})
