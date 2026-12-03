import { Initiative } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { INITIATIVE } from '../../../domaine/tests/fixtures/exemples.ts'
import { analyser, serialiser } from '../src/format.ts'

// UX-E03-F06 : `dev_par_trimestre` est omis du fichier tant qu'il est vide, écrit et relu quand il est renseigné (initiative et lot).
const base = { ...INITIATIVE, liens: [], lots: [{ id: 'INI-009-L1', titre: 'Socle', statut: 'a_planifier' }], compteurLots: 1 }

describe('dev_par_trimestre dans les fichiers', () => {
  it('omis tant qu’il est vide', () => {
    const texte = serialiser(Initiative.parse(base))
    expect(texte).not.toContain('dev_par_trimestre')
  })
  it('écrit pour l’initiative et pour le lot, puis relu', () => {
    const ini = Initiative.parse({ ...base, devParTrimestre: 2.5, lots: [{ ...base.lots[0], devParTrimestre: 4 }] })
    const texte = serialiser(ini)
    expect(texte.match(/dev_par_trimestre/g)).toHaveLength(2)
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur.type === 'initiative' && [relu.valeur.devParTrimestre, relu.valeur.lots[0]?.devParTrimestre]).toEqual([2.5, 4])
  })
})
