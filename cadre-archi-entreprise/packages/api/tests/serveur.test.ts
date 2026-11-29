import { describe, expect, it } from 'vitest'
import { creerServeur, lireConfiguration } from '../src/index.ts'

describe('serveur api', () => {
  it('répond sur /sante', async () => {
    const reponse = await creerServeur().inject({ method: 'GET', url: '/sante' })
    expect(reponse.statusCode).toBe(200)
    expect(reponse.json()).toEqual({ statut: 'ok' })
  })
})

describe('configuration', () => {
  it('applique les valeurs par défaut', () => {
    expect(lireConfiguration({})).toEqual({ hote: '127.0.0.1', port: 4000, racineReferentiel: './referentiel-local' })
  })
  it('refuse un port invalide', () => {
    expect(() => lireConfiguration({ CADRE_API_PORT: 'abc' })).toThrow('CADRE_API_PORT')
  })
})
