import { describe, expect, it } from 'vitest'
import type { Decision, Initiative } from '@cadre/domaine'
import { abandonnerInitiative, reactiverInitiative } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const lue = async (m: ReturnType<typeof monde>, id: string): Promise<Initiative> => {
  const r = await m.depot.lire(id as never)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('initiative attendue')
  return r.valeur
}

describe('abandonnerInitiative (UX-E01-F06)', () => {
  it('abandonne l\'initiative avec motif, date et statut d\'avant, et inscrit une décision acceptée rattachée aux deux', async () => {
    const m = monde()
    await m.poser(ini('INI-001', { statut: 'en_instruction' }), ini('INI-002'))
    const r = await abandonnerInitiative(m.deps)({ initiative: 'INI-001', autre: 'INI-002', motif: 'Doublon avec INI-002' })
    expect(r.ok).toBe(true)
    const apres = await lue(m, 'INI-001')
    expect(apres).toMatchObject({ statut: 'abandonnee', motifAbandon: 'Doublon avec INI-002', statutAvantAbandon: 'en_instruction' })
    expect(apres.dateAbandon).not.toBeNull()
    const decision = r.ok ? (r.valeur.decision as Decision) : undefined
    expect(decision).toMatchObject({ typeDecision: 'arbitrage', statut: 'acceptee' })
    expect(decision?.liens.map((l) => l.cible).sort()).toEqual(['INI-001', 'INI-002'])
  })
  it('refuse sans motif et n\'écrit rien', async () => {
    const m = monde()
    await m.poser(ini('INI-001'), ini('INI-002'))
    const r = await abandonnerInitiative(m.deps)({ initiative: 'INI-001', autre: 'INI-002', motif: '   ' })
    expect(r.ok).toBe(false)
    expect((await lue(m, 'INI-001')).statut).not.toBe('abandonnee')
    expect((await m.depot.lister('decision')).length).toBe(0)
  })
  it('refuse une initiative déjà abandonnée ou clôturée', async () => {
    const m = monde()
    await m.poser(ini('INI-001', { statut: 'cloturee' }), ini('INI-002'))
    expect((await abandonnerInitiative(m.deps)({ initiative: 'INI-001', autre: 'INI-002', motif: 'x' })).ok).toBe(false)
  })
  it('est réservé à l\'architecte', async () => {
    const m = monde(['porteur'])
    await m.poser(ini('INI-001'), ini('INI-002'))
    expect((await abandonnerInitiative(m.deps)({ initiative: 'INI-001', autre: 'INI-002', motif: 'x' })).ok).toBe(false)
  })
})

describe('reactiverInitiative (UX-E01-F06)', () => {
  it('rend l\'initiative à son statut d\'avant et efface motif et date', async () => {
    const m = monde()
    await m.poser(ini('INI-001', { statut: 'en_arbitrage' }), ini('INI-002'))
    await abandonnerInitiative(m.deps)({ initiative: 'INI-001', autre: 'INI-002', motif: 'Doublon' })
    const r = await reactiverInitiative(m.deps)({ initiative: 'INI-001' })
    expect(r.ok).toBe(true)
    expect(await lue(m, 'INI-001')).toMatchObject({ statut: 'en_arbitrage', motifAbandon: null, dateAbandon: null, statutAvantAbandon: null })
  })
  it('refuse une initiative qui n\'est pas abandonnée', async () => {
    const m = monde()
    await m.poser(ini('INI-001'))
    expect((await reactiverInitiative(m.deps)({ initiative: 'INI-001' })).ok).toBe(false)
  })
})
