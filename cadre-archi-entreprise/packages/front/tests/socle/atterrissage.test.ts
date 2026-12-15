import { describe, expect, it } from 'vitest'
import { ecartApresModulation, ecartTrimestre, repartirLineaire, repartitionEgale, situation, type TrimestreAtterrissage } from '~/utils/fiches/atterrissage'

const quatre = (consomme: number | null = null): TrimestreAtterrissage[] =>
  ['T1', 'T2', 'T3', 'T4'].map((libelle, i) => ({ libelle, prevu: 25, module: null, consomme: i === 0 ? consomme : null }))

describe('atterrissage d\'une initiative (simulé)', () => {
  it('100 sur 4 trimestres : 25 par trimestre', () => {
    expect(repartirLineaire(100, 4)).toEqual([25, 25, 25, 25])
    expect(repartirLineaire(100, 3)).toEqual([33, 33, 34])
    expect(repartirLineaire(100, 0)).toEqual([])
  })
  it('sans relevé : atterrissage = budget', () => {
    expect(situation(quatre(), 100)).toMatchObject({ consomme: 0, atterrissage: 100, ecart: 0, releves: 0, restants: 4 })
  })
  it('T1 consomme 40 : atterrissage projeté 115, dépassement +15, non absorbé', () => {
    const s = situation(quatre(40), 100)
    expect(s).toMatchObject({ consomme: 40, atterrissage: 115, ecart: 15, releves: 1, restants: 3 })
    expect(ecartTrimestre(quatre(40)[0] as TrimestreAtterrissage)).toBe(15)
    expect(ecartTrimestre(quatre(40)[1] as TrimestreAtterrissage)).toBeNull()
  })
  it('moduler T2-T4 à 20 rattrape les 15 : total inchangé', () => {
    expect(ecartApresModulation(quatre(40), { T2: 20, T3: 20, T4: 20 }, 100)).toBe(0)
    expect(ecartApresModulation(quatre(40), { T2: 20, T3: 20, T4: 25 }, 100)).toBe(5)
    expect(ecartApresModulation(quatre(40), { T2: 10, T3: 20, T4: 20 }, 100)).toBe(-10)
  })
  it('répartition à parts égales du reste : 60 sur 3 trimestres', () => {
    expect(repartitionEgale(quatre(40), 100)).toEqual({ T2: 20, T3: 20, T4: 20 })
  })
  it('consommé supérieur au budget : le reste à répartir ne devient jamais négatif', () => {
    expect(repartitionEgale(quatre(130), 100)).toEqual({ T2: 0, T3: 0, T4: 0 })
  })
  it('un trimestre saisi est figé : la modulation l\'ignore', () => {
    expect(ecartApresModulation(quatre(40), { T1: 0, T2: 20, T3: 20, T4: 20 }, 100)).toBe(0)
  })
})

describe('lireMontantK : euros entiers (relecture UX-E36)', () => {
  it('« 2,01 » k€ donne 2010 € exactement, jamais 2010,0000000000002', async () => {
    const { lireMontantK } = await import('~/utils/fiches/atterrissage')
    expect(lireMontantK('2,01')).toBe(2010)
    expect(Number.isInteger(lireMontantK('1,17'))).toBe(true)
  })
})
