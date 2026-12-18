/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import { creerI18n } from '~/i18n/options'

// UX-E10-L5 : montage commun des tests des écrans technologies, évaluation et seuils (socle enregistré, dialogue à plat, API simulée).
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const Dialogue = defineComponent({
  props: { titre: { type: String, default: '' }, soumettre: { type: Boolean, default: false } },
  emits: ['ferme', 'soumet'],
  setup: (p, { slots, emit, expose }) => {
    expose({ fermer: () => undefined })
    return () => h(p.soumettre ? 'form' : 'div', { class: 'dialogue', 'data-titre': p.titre, onSubmit: (e: Event) => { e.preventDefault(); emit('soumet') } }, [slots['default']?.(), slots['pied']?.()])
  },
})
export const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink, Dialogue }, stubs: { Dialogue, OngletHistorique: true } })
export const ecrire = vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({}))
export const navigateTo = vi.fn<(...args: unknown[]) => Promise<undefined>>(async () => undefined)
export const refus = (code: string, detail?: string): Error => Object.assign(new Error('refus'), { statusCode: code === 'non_autorise' ? 403 : 400, data: { erreur: { code, ...(detail ? { detail } : {}) } } })

/** Globaux Nuxt du test ; `query` est la requête de la route. */
export const preparer = (query: Record<string, string> = {}, params: Record<string, string> = {}): void => {
  ecrire.mockReset()
  ecrire.mockImplementation(async () => ({}))
  navigateTo.mockClear()
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('definirEcran', vi.fn())
  vi.stubGlobal('useRoute', () => ({ query, params }))
  vi.stubGlobal('useApi', () => ({ lire: async () => ({}), ecrire }))
}
export const api = (lire: (c: string) => Promise<unknown>) => {
  const espion = vi.fn(lire)
  vi.stubGlobal('useApi', () => ({ lire: espion, ecrire }))
  return espion
}
