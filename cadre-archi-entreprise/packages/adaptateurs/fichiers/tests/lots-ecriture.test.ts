import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { LotEcriture } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DepotLotsFichiers } from '../src/index.ts'

let racine: string
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'lots-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })

const lot = (id: string, proprietaire: string, modifieLe = '2026-12-11T10:00:00.000Z'): LotEcriture => ({
  id: id as never, proprietaire, canal: 'mcp', client: null, statut: 'simule', creeLe: modifieLe as never, modifieLe: modifieLe as never,
  valideLe: null, moyenValidation: null, appliqueLe: null, operations: [], simulation: [], resultats: [],
})

describe('lots d\'écriture sur fichiers', () => {
  it('numérote, écrit, relit par propriétaire seulement, reprend la numérotation après redémarrage', async () => {
    const d = new DepotLotsFichiers(racine)
    const id = await d.prochainId()
    expect(id).toBe('LOT-1')
    await d.ecrire(lot(id, 'a.durand'))
    expect((await d.lire('a.durand', id))?.id).toBe('LOT-1')
    expect(await d.lire('p.martin', id)).toBeUndefined()
    expect(await d.lire('a.durand', '../x')).toBeUndefined()
    expect(await d.lister('p.martin')).toEqual([])
    expect(await new DepotLotsFichiers(racine).prochainId()).toBe('LOT-2')
  })

  it('purge les lots non modifiés depuis la date donnée', async () => {
    const d = new DepotLotsFichiers(racine)
    await d.ecrire(lot('LOT-1', 'a.durand', '2026-01-01T00:00:00.000Z'))
    await d.ecrire(lot('LOT-2', 'a.durand'))
    expect(await d.purger('2026-06-01T00:00:00.000Z')).toBe(1)
    expect((await d.lister('a.durand')).map((l) => l.id)).toEqual(['LOT-2'])
  })

  it('numérote différemment deux demandes simultanées', async () => {
    const d = new DepotLotsFichiers(racine)
    const [a, b] = await Promise.all([d.prochainId(), d.prochainId()])
    expect(a).not.toBe(b)
  })
})
