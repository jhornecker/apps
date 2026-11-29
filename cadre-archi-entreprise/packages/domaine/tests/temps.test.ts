import { describe, expect, it } from 'vitest'
import { compareDatesIso, DateIso, Echeance } from '../src/index.ts'

describe('DateIso', () => {
  it.each(['2026-12-03', '2028-02-29', '2026-01-01'])('accepte %s', (d) => {
    expect(DateIso.safeParse(d).success).toBe(true)
  })
  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '2026-12-3', '03/12/2026', '2026-12-03T10:00:00Z', '', 'demain'])('refuse %s', (d) => {
    expect(DateIso.safeParse(d).success).toBe(false)
  })
  it('compare chronologiquement', () => {
    expect(compareDatesIso(DateIso.parse('2026-01-02'), DateIso.parse('2026-12-01'))).toBe(-1)
    expect(compareDatesIso(DateIso.parse('2026-12-01'), DateIso.parse('2026-12-01'))).toBe(0)
  })
})

describe('Echeance', () => {
  it.each(['2027', '2027-T3', '2027-T1', '2027-09-30'])('accepte %s', (e) => {
    expect(Echeance.safeParse(e).success).toBe(true)
  })
  it.each(['2027-T5', '2027-T0', '27', '2027-9', '2027-02-30', 'T3', '2027-T3-1'])('refuse %s', (e) => {
    expect(Echeance.safeParse(e).success).toBe(false)
  })
})
