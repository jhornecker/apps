import { describe, expect, it } from 'vitest'
import { bornesTranches, choixCourant, comparerLignesParc, moisJusqua, optionsRetenue, rayonBulle, resoudreChoix, trancheFin, type LigneTriable } from '../src/index.ts'

// Petites règles des écrans de la notation (UX-E10-L4, LLD UX-E10-F09 N9-5 à N9-9).

describe('options et choix de retenue (N9-6)', () => {
  it('avec une proposée : elle d\'abord, puis les autres notes forcées ; sans proposée : cinq notes manuelles', () => {
    expect(optionsRetenue(3).map((o) => `${o.valeur}:${String(o.note)}:${o.mode}`)).toEqual(['proposee:3:proposee', '1:1:forcee', '2:2:forcee', '4:4:forcee', '5:5:forcee'])
    expect(optionsRetenue(null).every((o) => o.mode === 'manuelle')).toBe(true)
  })
  it('résout le choix : égale à la proposée → proposée ; vide ou inconnu → rien', () => {
    expect(resoudreChoix('proposee', 4)).toEqual({ mode: 'proposee', note: 4 })
    expect(resoudreChoix('4', 4)).toEqual({ mode: 'proposee', note: 4 })
    expect(resoudreChoix('2', 4)).toEqual({ mode: 'forcee', note: 2 })
    expect(resoudreChoix('2', null)).toEqual({ mode: 'manuelle', note: 2 })
    expect(resoudreChoix('proposee', null)).toBeNull()
    expect(resoudreChoix('', 3)).toBeNull()
    expect(resoudreChoix('9', 3)).toBeNull()
  })
  it('valeur initiale du sélecteur', () => {
    expect(choixCourant(3, 'proposee')).toBe('proposee')
    expect(choixCourant(3, 'forcee')).toBe('3')
    expect(choixCourant(null, null)).toBeNull()
  })
})

describe('carte TIME (N9-8, N9-9)', () => {
  it('rayon en racine carrée, minimum 8, nul si inconnu', () => {
    expect(rayonBulle(null)).toBeNull()
    expect(rayonBulle(10)).toBe(8)
    expect(rayonBulle(2100)).toBe(25.2)
  })
  it('tranches par année de fin : proche, moyenne, lointaine, sans objet ; fin atteinte sans date : proche', () => {
    const j = '2026-12-06'
    expect(trancheFin({ le: '2027-04-30', atteinte: false }, j)).toBe('proche')
    expect(trancheFin({ le: '2029-01-31', atteinte: false }, j)).toBe('moyenne')
    expect(trancheFin({ le: '2030-01-31', atteinte: false }, j)).toBe('lointaine')
    expect(trancheFin({ le: null, atteinte: true }, j)).toBe('proche')
    expect(trancheFin(null, j)).toBe('sans_objet')
    expect(bornesTranches(j).slice(0, 3)).toEqual([{ code: 'proche', de: null, a: 2027 }, { code: 'moyenne', de: 2028, a: 2029 }, { code: 'lointaine', de: 2030, a: null }])
  })
})

describe('tri du parc (N9-5)', () => {
  const l = (application: string, utilisateurs: number | null, priorite: LigneTriable['priorite'] = null): LigneTriable =>
    ({ application, criticite: 'haute', utilisateurs, sante: null, adequation: null, time: null, priorite, aRevoir: false })
  it('valeur vide en bas dans les deux sens, l\'ID départage', () => {
    const lignes = [l('APP-3', null), l('APP-2', 10), l('APP-1', 10), l('APP-4', 50)]
    expect(lignes.toSorted(comparerLignesParc('utilisateurs', 'asc')).map((x) => x.application)).toEqual(['APP-1', 'APP-2', 'APP-4', 'APP-3'])
    expect(lignes.toSorted(comparerLignesParc('utilisateurs', 'desc')).map((x) => x.application)).toEqual(['APP-4', 'APP-1', 'APP-2', 'APP-3'])
    expect([l('A', 1, 'basse'), l('B', 1, 'haute')].toSorted(comparerLignesParc('priorite', 'desc')).map((x) => x.application)).toEqual(['B', 'A'])
  })
})

describe('signal de fin de support (audit L4, M3)', () => {
  it('mois entiers jusqu\'à la fin : un mois commencé ne compte pas ; jamais négatif', () => {
    expect(moisJusqua('2026-12-06', '2027-04-30')).toBe(4)
    expect(moisJusqua('2026-12-06', '2027-10-31')).toBe(10)
    expect(moisJusqua('2026-12-06', '2027-01-05')).toBe(0)
    expect(moisJusqua('2026-12-06', '2027-01-06')).toBe(1)
    expect(moisJusqua('2026-12-06', '2026-11-30')).toBe(0)
  })
})
