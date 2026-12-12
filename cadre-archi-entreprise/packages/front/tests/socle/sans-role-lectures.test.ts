import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBadges } from '~/composables/useBadges'
import { useExtensions } from '~/composables/useExtensions'

/** Personne sans rôle (idéation seule) : ni badges ni extensions ne sont lus, ces routes lui répondraient 403 (TECH-E02-F08). */
const lire = vi.fn(async (chemin: string) => (chemin === 'extensions' ? { actives: ['architecture'] } : Promise.reject(new Error('source absente du test'))))
const session = (sansRole: boolean) => vi.stubGlobal('useSession', () => ({ etat: ref({ chargee: true, connecte: true, nom: null, roles: sansRole ? [] : ['architecte'], sansRole }) }))

beforeEach(() => {
  lire.mockClear()
  vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
  vi.stubGlobal('useApi', () => ({ lire }))
  vi.stubGlobal('computed', computed)
})

describe('lectures du chargement initial selon le rôle', () => {
  it('sans rôle : aucune requête pour les badges ni les extensions', async () => {
    session(true)
    const b = useBadges()
    await b.recharger()
    const e = useExtensions()
    await e.charger()
    expect(lire).not.toHaveBeenCalled()
    expect(b.badges.value).toEqual({})
    expect(e.actives.value).toEqual([])
  })
  it('avec un rôle : les badges et les extensions sont lus', async () => {
    session(false)
    await useBadges().recharger()
    const e = useExtensions()
    await e.charger()
    expect(lire.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['flash', 'matrice-gaps', 'objets?type=regle&statut=active', 'objets?type=technologie&statut=active', 'extensions'])
    expect(e.actives.value).toEqual(['architecture'])
  })
})
