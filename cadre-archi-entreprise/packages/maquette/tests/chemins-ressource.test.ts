import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

// UX-E18-F11 : le faux serveur du navigateur sert les chemins par ressource comme l'ancien chemin.
describe('faux serveur : chemins par ressource', () => {
  it('PATCH, geste et DELETE d’un lot, puis la conversation du chat', async () => {
    const s = creerFauxServeur()
    const cree = await s.fetcher<{ lots: { id: string }[] }>('/api/initiatives/INI-001/work-packages', { method: 'POST', body: { titre: 'Socle', livrables: null, dureeTrimestres: 1, demarrage: null, equipe: null } })
    const lot = cree.lots.at(-1)?.id ?? ''
    expect(lot).toMatch(/^INI-001-L\d+$/)
    await s.fetcher(`/api/work-packages/${lot}`, { method: 'PATCH', body: { titre: 'Socle v2' } })
    // Le geste atteint la vraie commande : une transition refusée par la règle métier est un 422, pas un chemin introuvable.
    const statut = await s.fetcher(`/api/work-packages/${lot}/change-status`, { method: 'POST', body: { vers: 'en_cours' } }).then(() => 200, (e: { statusCode?: number }) => e.statusCode)
    expect([200, 409, 422]).toContain(statut)
    await s.fetcher(`/api/work-packages/${lot}`, { method: 'DELETE' })
    const conv = await s.fetcher<{ id: string }>('/api/chat/conversations', { method: 'POST', body: {} })
    await s.fetcher(`/api/chat/conversations/${conv.id}`, { method: 'DELETE' })
    await expect(s.fetcher(`/api/chat/conversations/${conv.id}`)).rejects.toMatchObject({ statusCode: 404 })
  })
})
