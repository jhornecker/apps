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

describe('faux serveur : transverses en plus du coût saisi (RG-BUD-23)', () => {
  it('cocher la case ajoute les transverses au build et au demandé, la décocher revient au chiffre d\'avant', async () => {
    const s = creerFauxServeur()
    const lire = (): Promise<Vue & { build: { total: number; transverses: number } }> => s.fetcher('/api/budget/initiatives/INI-004/planning-budget')
    const avant = await lire()
    expect(avant.build.transverses).toBe(0)
    await s.fetcher('/api/commandes/definirTransversesInitiative', { method: 'POST', body: { id: 'INI-004', exercice: 'EXE-2027', enPlus: true } })
    const apres = await lire()
    expect(apres.build.transverses).toBeGreaterThan(0)
    expect(apres.build.total).toBe(avant.build.total + apres.build.transverses)
    expect(apres.etat.demande).toBe(avant.etat.demande + apres.build.transverses)
  })

  it('« Je dépasse » : la base inclut les transverses, l\'écart compte le supplément sur la hausse', async () => {
    const s = creerFauxServeur()
    await s.fetcher('/api/commandes/definirTransversesInitiative', { method: 'POST', body: { id: 'INI-004', exercice: 'EXE-2027', enPlus: true } })
    const r = await s.fetcher<{ accorde: number; controle: { ecart: number }; avant: { build: { transverses: number } }; apres: { build: { transverses: number } } }>(
      '/api/commandes/declarerDepassement', { method: 'POST', body: { id: 'INI-004', motif: 'Prix des licences', ajustements: [{ lot: 'INI-004-L1', delta: 30_000 }], simuler: true } })
    expect(r.avant.build.transverses).toBeGreaterThan(0)
    expect(r.apres.build.transverses).toBeGreaterThan(r.avant.build.transverses)
    expect(r.controle.ecart).toBeGreaterThan(30_000)
  })
})

describe('faux serveur : « Je dépasse » (UX-E40, W8)', () => {
  type Dep = { decision: 'direct' | 'comite'; appliquee: boolean; demande: string | null; accorde: number; controle: { ecart: number; bloquant: string | null }; apres: { demande: number } }
  const declarer = (s: ReturnType<typeof creerFauxServeur>, delta: number, simuler?: boolean, ini = 'INI-004') =>
    s.fetcher<Dep>('/api/commandes/declarerDepassement', { method: 'POST', body: { id: ini, motif: 'Prix des licences', ajustements: [{ lot: `${ini}-L1`, delta }], ...(simuler === undefined ? {} : { simuler }) } })

  it('simule sans écrire, puis applique sous le seuil de 10 % sans toucher au coût accordé', async () => {
    const s = creerFauxServeur()
    const sim = await declarer(s, 30_000, true)
    expect(sim).toMatchObject({ decision: 'direct', appliquee: false, accorde: 496_000, controle: { ecart: 30_000 } })
    expect((await s.fetcher<Vue>('/api/budget/initiatives/INI-004/planning-budget')).etat.demande).toBe(496_000)
    expect(await declarer(s, 30_000)).toMatchObject({ decision: 'direct', appliquee: true })
    const v = await s.fetcher<Vue>('/api/budget/initiatives/INI-004/planning-budget')
    expect(v.etat).toMatchObject({ demande: 526_000, retenu: 496_000 })
  })

  it('au-dessus du seuil, une demande part au comité et le build ne bouge pas', async () => {
    const s = creerFauxServeur()
    const r = await declarer(s, 80_000, undefined, 'INI-003')
    expect(r).toMatchObject({ decision: 'comite', appliquee: false, controle: { bloquant: 'pct' } })
    expect(r.demande).toMatch(/^DEC-/)
    expect((await s.fetcher<Vue>('/api/budget/initiatives/INI-003/planning-budget')).build.total).toBe(350_000)
  })

  it('quatre causes ensemble : le retard et le renfort coûtent, la fin recule, l\'avis d\'architecte est signalé', async () => {
    const s = creerFauxServeur()
    const r = await s.fetcher<Dep & { deduit: { cause: string }[]; avisArchitecte: boolean; decalageFin: number }>('/api/commandes/declarerDepassement', {
      method: 'POST',
      body: { id: 'INI-003', motif: 'Tout dépasse', simuler: true, ajustements: [{ lot: 'INI-003-L1', delta: 1_000 }], delais: [{ lot: 'INI-003-L1', trimestres: 1 }], renforts: [{ lot: 'INI-003-L2', personnes: 1 }], perimetre: { description: 'Site Est', cout: 2_000, nouvelleApplication: true } },
    })
    expect(r.deduit.map((d) => d.cause).toSorted()).toEqual(['charge', 'delai', 'perimetre'])
    expect(r.avisArchitecte).toBe(true)
    expect(r.decalageFin).toBe(1)
  })
})
