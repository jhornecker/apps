import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Rapprochement = { proches: { id: string }[]; liees: { id: string }[]; gestes: { decider: boolean; fusionner: boolean } }

/** Rapprochement des doublons sur le faux serveur : les vrais use cases et routes ; la paire IDE-007 / IDE-009 est posée par la vraie commande `lierIdees`. */
describe('faux serveur : rapprochement des doublons (UX-E24)', () => {
  it('l\'architecte voit IDE-009 liée à IDE-007 et une idée très proche à traiter', async () => {
    const s = creerFauxServeur('architecte', 'a.durand')
    const r = await s.fetcher<Rapprochement>('/api/ideas/IDE-007/similar')
    expect(r.liees.map((i) => i.id)).toEqual(['IDE-009'])
    expect(r.proches.map((i) => i.id)).toContain('IDE-019')
    expect(r.gestes.decider).toBe(true)
  })
  it('les doublons d\'initiatives sont réservés à l\'architecte et à la gouvernance', async () => {
    const s = creerFauxServeur('architecte', 'a.durand')
    const r = await s.fetcher<{ couples: { a: string; b: string }[] }>('/api/initiatives/duplicates')
    expect(r.couples.length).toBeGreaterThan(0)
    const c = creerFauxServeur('architecte', 'c.lefevre')
    await expect(c.fetcher('/api/initiatives/duplicates')).rejects.toMatchObject({ statusCode: 403 })
  })
})
