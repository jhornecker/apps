import { computed, ref } from 'vue'
import { beforeEach, vi } from 'vitest'
import { remettreCookies } from './cookies'

/**
 * Les composables auto-importés par Nuxt (`useExtensions`…) sont des globaux en test. Par défaut l'extension Architecture est active
 * (un référentiel du MVP est un référentiel d'architecture) ; un test qui en veut une autre re-stubbe `useExtensions`.
 */
beforeEach(() => {
  remettreCookies()
  // Rôles inconnus par défaut : aucune rubrique réservée (Santé) dans le menu ; un test qui en veut une re-stubbe `useSession`.
  vi.stubGlobal('useSession', () => ({ etat: ref({ chargee: true, connecte: true, nom: null, roles: [] as readonly string[] }) }))
  // Menu épinglé par défaut (état d'origine) ; le test du menu latéral re-stubbe `useMenu`.
  vi.stubGlobal('useMenu', () => ({ epingle: ref(true), ouvert: computed(() => true), survol: ref(false), basculer: () => undefined, ouvrir: () => undefined, fermer: () => undefined }))
  vi.stubGlobal('useRouter', () => ({ push: () => undefined }))
  vi.stubGlobal('useRoute', () => ({ query: {} }))
  vi.stubGlobal('navigateTo', () => undefined)
  vi.stubGlobal('usePleinEcran', () => ({ actif: ref(false), basculer: () => undefined, quitter: () => undefined }))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture']), chargees: computed(() => true), charger: async () => undefined, active: (e: string) => e === 'architecture' }))
})
