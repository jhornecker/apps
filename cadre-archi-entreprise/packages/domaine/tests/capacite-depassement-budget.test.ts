import { describe, expect, it } from 'vitest'
import { bandeauVueCapacitaire, calculerPortefeuilleTrimestre, type EntreePortefeuilleTrimestre } from '../src/index.ts'

const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']
const entree = (squads: number[], besoins: number[], extra: Partial<EntreePortefeuilleTrimestre> = {}): EntreePortefeuilleTrimestre => ({
  portefeuille: 'digital', trimestres: T.slice(0, besoins.length), besoins, squads, trimestresExercice: T, trimestresEngages: 4, coutSquadAn: 880_000, ...extra,
})

describe('dépassement converti en budget (UX-E03-F06)', () => {
  it("16 développeurs d'enveloppe, besoin de 20 : 4 dev au-dessus, converti avec la même formule", () => {
    const coutDevTrimestre = 1.8 * 55 * 700
    const v = calculerPortefeuilleTrimestre(entree([4, 4, 4, 4], [20, 16], { coutDevTrimestre }))
    expect(v.pic).toBe(4)
    expect(v.trimestres[0]?.coutDepassement).toBe(Math.round(4 * coutDevTrimestre))
    expect(v.trimestres[1]?.coutDepassement).toBe(0)
    expect(v.coutDepassement).toBe(Math.round(4 * coutDevTrimestre))
    expect(bandeauVueCapacitaire([v]).coutDepassement).toBe(v.coutDepassement)
  })
  it('sans conversion : aucun coût', () => {
    expect(calculerPortefeuilleTrimestre(entree([4], [8])).coutDepassement).toBeNull()
  })
})
