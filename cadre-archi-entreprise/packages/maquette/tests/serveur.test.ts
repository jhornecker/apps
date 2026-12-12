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
  it('modifie un portefeuille (le code désigne), refuse un code inconnu ou une valeur invalide', async () => {
    const s = creerFauxServeur()
    const corps = { code: 'data', libelle: 'Données', proprietaire: null, instance: 'INS-02', plafondP1: 7 }
    await s.fetcher('/api/commandes/modifierPortefeuille', { method: 'POST', body: corps })
    const r = await s.fetcher<{ portefeuilles: { code: string; libelle: string; instanceLien: { id: string } | null }[] }>('/api/portefeuilles')
    expect(r.portefeuilles).toHaveLength(4)
    expect(r.portefeuilles.find((p) => p.code === 'data')).toMatchObject({ libelle: 'Données', instanceLien: { id: 'INS-02' } })
    await expect(s.fetcher('/api/commandes/modifierPortefeuille', { method: 'POST', body: { ...corps, code: 'inconnu' } })).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'objet_introuvable' } } })
    await expect(s.fetcher('/api/commandes/modifierPortefeuille', { method: 'POST', body: { ...corps, plafondP1: -1 } })).rejects.toMatchObject({ statusCode: 400 })
  })
  it('une route non simulée échoue avec le code de la maquette', async () => {
    await expect(creerFauxServeur().fetcher('/api/initiatives')).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
  })
  it('refuse un code invalide', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/commandes/creerPortefeuille', { method: 'POST', body: { code: 'Pas Bon', libelle: 'X' } })).rejects.toMatchObject({ statusCode: 400 })
  })
  it('session fictive : architecte', async () => {
    const s = creerFauxServeur()
    expect(await s.fetcher('/api/moi')).toEqual({ id: expect.any(String), roles: ['architecte'] })
  })
})
