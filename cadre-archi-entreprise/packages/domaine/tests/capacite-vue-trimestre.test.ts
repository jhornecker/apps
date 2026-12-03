import { describe, expect, it } from 'vitest'
import {
  bandeauVueCapacitaire, besoinDev, besoinSoutenu, calculerPortefeuilleTrimestre, plusLongueSuiteAuDessus, repartirEnSquads, verdictDeSuite,
  type EntreePortefeuilleTrimestre,
} from '../src/index.ts'

const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2']
const entree = (portefeuille: string, squads: number[], besoins: number[], extra: Partial<EntreePortefeuilleTrimestre> = {}): EntreePortefeuilleTrimestre => ({
  portefeuille, trimestres: T.slice(0, besoins.length), besoins, squads, trimestresExercice: T.slice(0, 4), trimestresEngages: 4, coutSquadAn: 880_000, ...extra,
})

describe('besoin et squads', () => {
  it('besoin en développeurs : charge au trimestre ÷ (jours productifs × focalisation) = 44 j par défaut', () => {
    expect(besoinDev(440, { joursProductifsTrimestre: 55, focalisation: 0.8 })).toBeCloseTo(10)
  })
  it('squads de 3 à 5 développeurs à parts égales : 6 dev = 2 squads de 3', () => {
    expect(repartirEnSquads(6)).toEqual([3, 3])
    expect(repartirEnSquads(16)).toEqual([4, 4, 4, 4])
    expect(repartirEnSquads(9)).toEqual([5, 4])
    expect(repartirEnSquads(4)).toEqual([4])
    expect(repartirEnSquads(0)).toEqual([])
  })
  it('besoin soutenu : moyenne arrondie au-dessus', () => {
    expect(besoinSoutenu([8, 29, 29, 20])).toBe(22)
    expect(besoinSoutenu([8, 8, 8, 8])).toBe(8)
    expect(besoinSoutenu([])).toBe(0)
  })
})

describe('verdict', () => {
  it('plus longue suite consécutive au-dessus de l’enveloppe', () => {
    expect(plusLongueSuiteAuDessus([8, 29, 29, 20, 12], 16)).toBe(3)
    expect(plusLongueSuiteAuDessus([30, 10, 30], 20)).toBe(1)
    expect(plusLongueSuiteAuDessus([20, 20], 20)).toBe(0)
  })
  it('0 dans l’enveloppe, 1 allonger, 2 à arbitrer, 3 et plus staffer ou supprimer', () => {
    expect([0, 1, 2, 3, 6].map((n) => verdictDeSuite(n))).toEqual(['dans_enveloppe', 'allonger', 'a_arbitrer', 'staffer_ou_supprimer', 'staffer_ou_supprimer'])
  })
  it('seuils paramétrables', () => {
    expect(verdictDeSuite(2, { seuilAllongerTrimestres: 2, seuilStafferTrimestres: 4 })).toBe('allonger')
    expect(verdictDeSuite(3, { seuilAllongerTrimestres: 2, seuilStafferTrimestres: 4 })).toBe('a_arbitrer')
  })
})

describe('jeu de référence de la maquette', () => {
  const digital = calculerPortefeuilleTrimestre(entree('digital', [4, 4, 4, 4], [8, 29, 29, 20, 12]))
  const finance = calculerPortefeuilleTrimestre(entree('finance', [5, 4], [8, 8, 11, 8, 8, 4]))
  const socle = calculerPortefeuilleTrimestre(entree('socle', [5, 5, 5, 5], [21, 30, 10, 10]))

  it('Digital : 16 dev, 3 trimestres au-dessus, staffer ou supprimer, pic +13', () => {
    expect(digital.enveloppe).toEqual({ squads: 4, developpeurs: 16, composition: [4, 4, 4, 4] })
    expect(digital.trimestresAuDessus).toBe(3)
    expect(digital.verdict).toBe('staffer_ou_supprimer')
    expect(digital.pic).toBe(13)
    expect(digital.besoinSoutenu).toBe(22)
    expect(digital.ecartSoutenu).toBe(-6)
    expect(digital.trimestres.map((t) => t.depassement)).toEqual([0, 13, 13, 4, 0])
    expect(digital.coutSquads).toBe(3_520_000)
  })
  it('Finance : 9 dev, 1 trimestre au-dessus, allonger', () => {
    expect(finance.trimestresAuDessus).toBe(1)
    expect(finance.verdict).toBe('allonger')
    expect(finance.pic).toBe(2)
  })
  it('Socle : 20 dev, 2 trimestres au-dessus, à arbitrer', () => {
    expect(socle.trimestresAuDessus).toBe(2)
    expect(socle.verdict).toBe('a_arbitrer')
  })
  it('engagement : engagée sur 4 trimestres puis à renouveler', () => {
    expect(finance.trimestres.map((t) => t.engagement)).toEqual(['engagee', 'engagee', 'engagee', 'engagee', 'a_renouveler', 'a_renouveler'])
  })
  it('jamais d’agrégat entre portefeuilles : le bandeau liste chaque portefeuille, sans besoin ni écart additionné', () => {
    const b = bandeauVueCapacitaire([digital, finance, socle])
    expect(b.portefeuilles.map((p) => [p.portefeuille, p.verdict, p.ecartSoutenu])).toEqual([['digital', 'staffer_ou_supprimer', -6], ['finance', 'allonger', 0], ['socle', 'a_arbitrer', 2]])
    expect(Object.keys(b).sort()).toEqual(['coutDepassement', 'coutSquads', 'developpeurs', 'portefeuilles', 'squads'])
    expect(b.squads).toBe(10)
    expect(b.developpeurs).toBe(45)
    expect(b.coutSquads).toBe(8_800_000)
  })
  it('sans coût de squad paramétré : coût nul', () => {
    const p = calculerPortefeuilleTrimestre(entree('x', [3], [1], { coutSquadAn: null }))
    expect(p.coutSquads).toBeNull()
    expect(bandeauVueCapacitaire([p]).coutSquads).toBeNull()
  })
  it('enveloppe vide : tout besoin est au-dessus', () => {
    const p = calculerPortefeuilleTrimestre(entree('x', [], [2, 2, 2]))
    expect(p.verdict).toBe('staffer_ou_supprimer')
  })
})
