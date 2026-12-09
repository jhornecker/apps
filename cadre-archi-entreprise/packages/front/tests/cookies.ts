import { ref, type Ref } from 'vue'
import { vi } from 'vitest'
import { COOKIE_MODE_CAMPAGNE, type ModeEdition } from '~/utils/mode-edition'

/**
 * Cookies de test : `useCookie` (auto-importé par Nuxt) rend un état partagé par nom, comme le fait le navigateur. Posé avant chaque
 * test (`setup.ts`) ; un test qui appelle `vi.unstubAllGlobals()` le repose par `fixerMode` ou `remettreCookies`.
 */
const cookies = new Map<string, Ref<unknown>>()

export const remettreCookies = (): void => {
  cookies.clear()
  vi.stubGlobal('useCookie', (nom: string, options?: { default?: () => unknown }) => {
    if (!cookies.has(nom)) cookies.set(nom, ref(options?.default?.()))
    return cookies.get(nom)
  })
}

/** Règle le mode lecture / édition de la campagne avant de monter un composant (cookie `cadre_mode_campagne`). */
export const fixerMode = (mode: ModeEdition | string): void => {
  remettreCookies()
  cookies.set(COOKIE_MODE_CAMPAGNE, ref(mode))
}
