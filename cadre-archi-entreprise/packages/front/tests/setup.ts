import { computed } from 'vue'
import { beforeEach, vi } from 'vitest'

/**
 * Les composables auto-importés par Nuxt (`useExtensions`…) sont des globaux en test. Par défaut l'extension Architecture est active
 * (un référentiel du MVP est un référentiel d'architecture) ; un test qui en veut une autre re-stubbe `useExtensions`.
 */
beforeEach(() => {
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture']), charger: async () => undefined, active: (e: string) => e === 'architecture' }))
})
