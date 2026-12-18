import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Vue = { periode: { debut: string; fin: string; duree: number } | null; lots: { id: string; parDefaut: boolean; total: number }[]; build: { total: number }; etat: { demande: number; retenu: number | null }; repartition: { prevu: number }[]; dureeMaxTrimestres: number }

describe('faux serveur : lecture Planning et Budget par lot (UX-E40)', () => {
  it('rend la période, les lots, le build cumulé et une répartition dont le total est exact', async () => {
    const s = creerFauxServeur()
    const v = await s.fetcher<Vue>('/api/budget/initiatives/INI-004/planning-budget')
    expect(v.lots.length).toBeGreaterThan(0)
    expect(v.build.total).toBe(v.lots.reduce((t, l) => t + l.total, 0))
    expect(v.repartition.reduce((t, r) => t + r.prevu, 0)).toBe(v.build.total)
    expect(v.dureeMaxTrimestres).toBe(8)
    expect(v.etat.demande).toBeGreaterThanOrEqual(v.build.total)
  })

  it('une initiative sans budget a quand même son lot par défaut', async () => {
    const s = creerFauxServeur()
    const v = await s.fetcher<Vue>('/api/budget/initiatives/INI-008/planning-budget')
    expect(v.lots).toHaveLength(1)
    expect(v.lots[0]?.parDefaut).toBe(true)
    expect(v.build.total).toBe(0)
  })
})
