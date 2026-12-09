import { describe, expect, it } from 'vitest'
import { creerHorlogeSysteme, jourDansFuseau } from '../src/horloge.ts'

describe('horloge du système', () => {
  it('le jour est celui du fuseau de l\'organisation : 23 h 30 UTC, c\'est déjà le lendemain à Paris (hiver et été)', () => {
    const hiver = creerHorlogeSysteme('Europe/Paris', () => new Date('2026-11-29T23:30:00.000Z'))
    expect(hiver.aujourdhui()).toBe('2026-11-30')
    expect(hiver.maintenant()).toBe('2026-11-29T23:30:00.000Z')
    expect(creerHorlogeSysteme('Europe/Paris', () => new Date('2026-07-14T22:30:00.000Z')).aujourdhui()).toBe('2026-07-15')
    expect(creerHorlogeSysteme('Europe/Paris', () => new Date('2026-11-29T22:59:00.000Z')).aujourdhui()).toBe('2026-11-29')
  })
  it('un autre fuseau décale le jour dans l\'autre sens ; le défaut est Europe/Paris', () => {
    expect(jourDansFuseau(new Date('2026-11-30T02:00:00.000Z'), 'America/New_York')).toBe('2026-11-29')
    expect(creerHorlogeSysteme(undefined, () => new Date('2026-12-31T23:10:00.000Z')).aujourdhui()).toBe('2027-01-01')
  })
})
