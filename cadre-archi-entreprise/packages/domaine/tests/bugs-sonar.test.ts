import { describe, expect, it } from 'vitest'
import { codeDepuisLibelle, comparerCodes, proposerProduit } from '../src/index.ts'

// TECH-E02-F02 : correctifs des bugs signalés par Sonar, sans changement de comportement.
describe('comparerCodes (tri explicite des codes et identifiants)', () => {
  it('donne exactement l\'ordre de `sort()` sans comparateur (unités UTF-16), quelle que soit la locale', () => {
    const codes = ['socle', 'Digital', 'éco', 'eco', 'INI-010', 'INI-009', '2027-01-01', '2026-12-31', 'zz', 'Zz', '']
    expect(codes.toSorted(comparerCodes)).toEqual([...codes].sort())
  })
})

describe('regex à priorité explicite (S5850)', () => {
  it('codeDepuisLibelle retire les soulignés de tête et de queue, pas ceux du milieu', () => {
    expect(codeDepuisLibelle('__Mon   portefeuille !__', new Set())).toBe('mon_portefeuille')
  })
  it('proposerProduit retire les tirets de tête et de queue, garde ceux du milieu', () => {
    expect(proposerProduit(' -Windows Server- ')).toBe('windows-server')
  })
})
