import { describe, expect, it } from 'vitest'
import { CriteresGrille, contexteMontants, GrilleArbitrage, montantsInitiative, reliquatsEngages, runNouveauParPortefeuille, SyntheseCampagne, syntheseExercice } from '../src/index.ts'
import { exercice2027, initiatives2027 } from './fixtures/campagne-2027.ts'

// S1 : le contrat (schémas) et la fixture de la campagne 2027 du prototype.
const lignes = () => {
  const e = exercice2027()
  return initiatives2027().map((i) => ({ ...montantsInitiative(i, contexteMontants(e, i.portefeuille, i.equipe)), portefeuille: i.portefeuille }))
}

describe('fixture campagne-2027', () => {
  it('rend disponible 2 205, réserve 305, reliquats 895 (F01)', () => {
    const e = exercice2027()
    const l = lignes()
    const reliquats = reliquatsEngages(l)
    expect(reliquats.total).toBe(895_000)
    const s = syntheseExercice(e, {
      reliquatsEngages: reliquats.total, reliquatsParPortefeuille: reliquats.parPortefeuille, runNouveauParPortefeuille: runNouveauParPortefeuille(l),
      codesConnus: ['digital', 'finance', 'data', 'socle'],
    })
    expect(s.detail.disponible).toBe(2_205_000)
    expect(s.sommeEnveloppes).toBe(1_900_000)
    expect(s.reserve).toBe(305_000)
    expect(initiatives2027()).toHaveLength(20)
  })

  it('les critères par défaut', () => {
    expect(CriteresGrille.parse({})).toEqual({ affichage: 'classique', ordre: 'construction', tri: null, portefeuille: null, priorites: [], planification: null })
  })

  it('les schémas sont stricts', () => {
    expect(GrilleArbitrage.safeParse({}).success).toBe(false)
    expect(SyntheseCampagne.safeParse({}).success).toBe(false)
  })
})
