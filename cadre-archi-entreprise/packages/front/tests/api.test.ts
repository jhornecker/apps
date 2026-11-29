import { describe, expect, it } from 'vitest'
import { creerClientApi } from '~/composables/useApi'

describe('client API', () => {
  it('lit le jeton CSRF une fois et l\'envoie sur chaque écriture, jamais sur une lecture', async () => {
    const appels: { url: string; headers?: Record<string, string> }[] = []
    const api = creerClientApi((async (url: string, o?: { headers?: Record<string, string> }) => {
      appels.push({ url, ...(o?.headers !== undefined ? { headers: o.headers } : {}) })
      return url === '/auth/session' ? { connecte: true, csrf: 'C1' } : {}
    }) as never)
    await api.lire('initiatives')
    await api.ecrire('initiatives', 'POST', { titre: 'x' })
    await api.ecrire('initiatives/INI-001', 'PATCH', {})
    expect(appels.filter((a) => a.url === '/auth/session')).toHaveLength(1)
    expect(appels.find((a) => a.url === '/api/initiatives' && a.headers === undefined)).toBeDefined()
    expect(appels.filter((a) => a.headers?.['x-csrf-token'] === 'C1')).toHaveLength(2)
  })

  it('refuse d\'écrire sans session', async () => {
    const api = creerClientApi((async () => ({ connecte: false })) as never)
    await expect(api.ecrire('x', 'POST')).rejects.toThrow('non_authentifie')
  })
})
