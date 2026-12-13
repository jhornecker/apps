import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { swaggerDemande } from '../src/swagger.ts'
import { ErreurDemarrage } from '../src/configuration.ts'

describe('Swagger UI local (UX-E18-F04)', () => {
  it('sans réglage, la documentation n’est jamais servie (401 sans jeton)', async () => {
    const serveur = await creerServeur({ authentifier: async () => undefined })
    const r = await serveur.inject({ method: 'GET', url: '/catalogue/openapi.json' })
    expect(r.statusCode).toBe(401)
    expect(r.body).not.toContain('openapi')
  })

  it('avec le réglage, la page, ses scripts et le document sont servis sans jeton', async () => {
    const serveur = await creerServeur({ authentifier: async () => undefined, swagger: true })
    const page = await serveur.inject({ method: 'GET', url: '/catalogue/' })
    expect(page.statusCode).toBe(200)
    const doc = await serveur.inject({ method: 'GET', url: '/catalogue/openapi.json' })
    expect(doc.statusCode).toBe(200)
    expect(JSON.parse(doc.body).openapi).toBe('3.1.0')
    for (const f of ['init.js', 'swagger-ui.css', 'swagger-ui-bundle.js']) expect((await serveur.inject({ method: 'GET', url: `/catalogue/${f}` })).statusCode).toBe(200)
  })

  it('les routes métier restent protégées quand la documentation est allumée', async () => {
    const serveur = await creerServeur({ authentifier: async () => undefined, swagger: true })
    expect((await serveur.inject({ method: 'GET', url: '/moi' })).statusCode).toBe(401)
  })

  it('le réglage est refusé en production', () => {
    expect(swaggerDemande({})).toBe(false)
    expect(swaggerDemande({ CADRE_SWAGGER: 'actif' })).toBe(true)
    expect(() => swaggerDemande({ CADRE_SWAGGER: 'actif', NODE_ENV: 'production' })).toThrow(ErreurDemarrage)
  })
})
