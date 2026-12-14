import { createRequire } from 'node:module'
import type * as FastifyModule from 'fastify'
import { vi } from 'vitest'
import { traduireAncienChemin } from '../packages/api/src/anciens-chemins.ts'

/**
 * Les tests de l'API écrivent encore les lectures à l'ancien nom (`GET /objets/INI-001`) : les routes n'existent plus qu'à leur chemin anglais, l'appel
 * `inject` est donc traduit avant d'entrer dans Fastify. Un chemin déjà neuf ou inconnu passe tel quel (404 comme avant).
 */
// Le chemin de `fastify` est celui que voit l'API (pnpm : node_modules du paquet), pas celui de la racine.
const fastifyDeLApi = createRequire(new URL('../packages/api/package.json', import.meta.url)).resolve('fastify')
vi.doMock(fastifyDeLApi, async (importOriginal: () => Promise<typeof FastifyModule>) => {
  const original = await importOriginal()
  const creer = ((...args: Parameters<typeof original.default>) => {
    const serveur = original.default(...args)
    const inject = serveur.inject.bind(serveur) as (o?: unknown) => unknown
    ;(serveur as unknown as { inject: unknown }).inject = (o?: unknown) => {
      if (typeof o === 'object' && o !== null && typeof (o as { url?: unknown }).url === 'string') return inject({ ...o, url: traduireAncienChemin((o as { url: string }).url) })
      return typeof o === 'string' ? inject(traduireAncienChemin(o)) : inject(o)
    }
    return serveur
  }) as typeof original.default
  Object.assign(creer, original.default)
  return { ...original, default: creer }
})
