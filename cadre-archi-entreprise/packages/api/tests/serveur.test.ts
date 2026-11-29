import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

describe('serveur api', () => {
  it('répond sur /sante', async () => {
    const reponse = await creerServeur().inject({ method: 'GET', url: '/sante' })
    expect(reponse.statusCode).toBe(200)
    expect(reponse.json()).toEqual({ statut: 'ok' })
  })
})
