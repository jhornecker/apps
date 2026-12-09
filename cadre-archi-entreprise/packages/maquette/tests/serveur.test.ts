import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

describe('faux serveur de la maquette', () => {
  it('rend les portefeuilles du jeu fictif, conformes au schéma de sortie de l’API', async () => {
    const s = creerFauxServeur()
    const r = await s.fetcher<{ portefeuilles: { code: string; instanceLien: { id: string } | null }[] }>('/api/portefeuilles')
    expect(r.portefeuilles.map((p) => p.code)).toEqual(['digital', 'finance', 'socle', 'data'])
    expect(r.portefeuilles[0]?.instanceLien?.id).toBe('INS-01')
  })
  it('crée un portefeuille, refuse un doublon, puis se réinitialise', async () => {
    const s = creerFauxServeur()
    const corps = { code: 'essai', libelle: 'Essai', proprietaire: null, instance: null, plafondP1: 2 }
    await s.fetcher('/api/commandes/creerPortefeuille', { method: 'POST', body: corps })
    expect((await s.fetcher<{ portefeuilles: unknown[] }>('/api/portefeuilles')).portefeuilles).toHaveLength(5)
    await expect(s.fetcher('/api/commandes/creerPortefeuille', { method: 'POST', body: corps })).rejects.toMatchObject({ statusCode: 400, data: { erreur: { detail: 'code_en_double' } } })
    s.reinitialiser()
    expect((await s.fetcher<{ portefeuilles: unknown[] }>('/api/portefeuilles')).portefeuilles).toHaveLength(4)
  })
  it('refuse un code invalide', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/commandes/creerPortefeuille', { method: 'POST', body: { code: 'Pas Bon', libelle: 'X' } })).rejects.toMatchObject({ statusCode: 400 })
  })
  it('session fictive : architecte', async () => {
    const s = creerFauxServeur()
    expect(await s.fetcher('/api/moi')).toEqual({ roles: ['architecte'] })
  })
})
