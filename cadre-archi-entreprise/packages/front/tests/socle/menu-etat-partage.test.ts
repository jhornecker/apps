import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useMenu } from '~/composables/useMenu'

describe('état du menu sans cookie partagé', () => {
  it('la coque et le menu voient le même état même si chaque cookie a sa propre copie', () => {
    // Navigateur qui refuse le cookie (aperçu isolé) : chaque appel à useCookie rend une copie indépendante.
    vi.stubGlobal('useCookie', (_nom: string, options?: { default?: () => unknown }) => ref(options?.default?.()))
    const etats = new Map<string, ReturnType<typeof ref>>()
    vi.stubGlobal('useState', (cle: string, init: () => unknown) => {
      if (!etats.has(cle)) etats.set(cle, ref(init()))
      return etats.get(cle)
    })
    const coque = useMenu()
    const menu = useMenu()
    expect(coque.epingle.value).toBe(menu.epingle.value)
    menu.basculer()
    expect(coque.epingle.value).toBe(menu.epingle.value)
    expect(coque.ouvert.value).toBe(menu.ouvert.value)
    vi.unstubAllGlobals()
  })
})
