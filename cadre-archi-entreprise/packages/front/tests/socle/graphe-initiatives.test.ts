import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import GrapheInitiatives from '~/components/socle/GrapheInitiatives.vue'
import { creerI18n } from '~/i18n/options'
import * as F from './cout-valeur-fixtures'

// Vue « Coût × valeur » de la page Initiatives (maquette) : lecture de la campagne par défaut, cartes d'indicateurs, compteur des initiatives mises de côté.
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (_, { slots }) => () => h('a', { href: '#' }, slots['default']?.()) })
let lire: ReturnType<typeof vi.fn<(c: string) => Promise<unknown>>>
let naviguer: ReturnType<typeof vi.fn>
beforeEach(() => {
  lire = vi.fn(async (c: string) => (c === 'budget/exercices' ? { exercices: [], peutCreer: false, campagneParDefaut: 'EXE-2027' } : c.endsWith('/syntheses-campagnes') ? { campagnes: [{ campagne: 'EXE-2027-A', nature: 'annuelle' }] } : F.annuelle))
  naviguer = vi.fn()
  vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
  vi.stubGlobal('navigateTo', naviguer)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useState', (_cle: string, init?: () => unknown) => ref(init?.() ?? null))
})
afterEach(() => vi.unstubAllGlobals())
const monter = () => mount(GrapheInitiatives, { global: { plugins: [creerI18n()], components: { ...socle, NuxtLink } } })

describe('graphe coût × valeur des initiatives', () => {
  it('lit la campagne par défaut puis affiche le nuage et les cartes', async () => {
    const w = monter()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith(expect.stringContaining('budget/campagnes/EXE-2027-A/cout-valeur'))
    expect(w.find('[data-testid="graphe-initiatives"]').exists()).toBe(true)
    expect(w.text()).toContain('Quick wins')
    expect(w.text()).toContain('Mises de côté')
  })
  it('affiche une erreur quand la lecture échoue', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
})
