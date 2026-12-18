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

describe('faux serveur : « Je dépasse » (UX-E40, W8)', () => {
  type Dep = { decision: 'direct' | 'comite'; appliquee: boolean; demande: string | null; accorde: number; controle: { ecart: number; bloquant: string | null }; apres: { demande: number } }
  const declarer = (s: ReturnType<typeof creerFauxServeur>, delta: number, simuler?: boolean, ini = 'INI-004') =>
    s.fetcher<Dep>('/api/commandes/declarerDepassement', { method: 'POST', body: { id: ini, motif: 'Prix des licences', ajustements: [{ lot: `${ini}-L1`, delta }], ...(simuler === undefined ? {} : { simuler }) } })

  it('simule sans écrire, puis applique sous le seuil de 10 % sans toucher au coût accordé', async () => {
    const s = creerFauxServeur()
    const sim = await declarer(s, 30_000, true)
    expect(sim).toMatchObject({ decision: 'direct', appliquee: false, accorde: 460_000, controle: { ecart: 30_000 } })
    expect((await s.fetcher<Vue>('/api/budget/initiatives/INI-004/planning-budget')).etat.demande).toBe(460_000)
    expect(await declarer(s, 30_000)).toMatchObject({ decision: 'direct', appliquee: true })
    const v = await s.fetcher<Vue>('/api/budget/initiatives/INI-004/planning-budget')
    expect(v.etat).toMatchObject({ demande: 490_000, retenu: 460_000 })
  })

  it('au-dessus du seuil, une demande part au comité et le build ne bouge pas', async () => {
    const s = creerFauxServeur()
    const r = await declarer(s, 80_000, undefined, 'INI-003')
    expect(r).toMatchObject({ decision: 'comite', appliquee: false, controle: { bloquant: 'pct' } })
    expect(r.demande).toMatch(/^DEC-/)
    expect((await s.fetcher<Vue>('/api/budget/initiatives/INI-003/planning-budget')).build.total).toBe(350_000)
  })
})

