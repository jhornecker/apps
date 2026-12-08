import { describe, expect, it } from 'vitest'
import { listeCourte } from '../src/chat/masse/alertes-masse.ts'

// UX-E13-L4 : la liste de codes d'un signal (`plafond_p1_respecte_masse`) ne coupe jamais un code en deux.

describe('listeCourte', () => {
  it('garde tout ce qui tient, dans l\'ordre, séparé par « , »', () => {
    expect(listeCourte(['digital', 'finance'])).toBe('digital, finance')
    expect(listeCourte([])).toBe('')
  })

  it('au-delà de 200 caractères : des codes entiers, puis « … » ; jamais un code coupé', () => {
    const codes = Array.from({ length: 40 }, (_, i) => `portefeuille-${String(i).padStart(2, '0')}`)
    const s = listeCourte(codes)
    expect(s.length).toBeLessThanOrEqual(200)
    expect(s.endsWith('…')).toBe(true)
    const gardes = s.slice(0, -1).split(', ')
    expect(gardes.length).toBeGreaterThan(5)
    expect(gardes.length).toBeLessThan(codes.length)
    expect(gardes).toEqual(codes.slice(0, gardes.length))
  })

  it('un seul code plus long que la limite : « … » seul, jamais un fragment', () => {
    expect(listeCourte(['x'.repeat(300)])).toBe('…')
  })
})
