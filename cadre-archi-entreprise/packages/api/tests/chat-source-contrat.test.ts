import { describe, expect, it } from 'vitest'
import { demarrer } from './chat-masse.test.ts'

/** Contrat API de L5 (UX-E13-L5) : route du fichier d'arbitrage et entrée du message. Le contenu du classeur est écrit par dev-back. */
describe('GET /chat/conversations/:id/propositions/:proposition/arbitrage.xlsx', () => {
  it('refuse un identifiant mal formé (400), une conversation inconnue ou d’un autre (404), sans indice', async () => {
    const a = await demarrer()
    const id = await a.creer()
    expect((await a.get(`/chat/conversations/${id}/propositions/xx/arbitrage.xlsx`)).statusCode).toBe(400)
    expect((await a.get(`/chat/conversations/${id}/propositions/PRO-1/arbitrage.xlsx`)).statusCode).toBe(404)
    expect((await a.get(`/chat/conversations/${id}/propositions/PRO-1/arbitrage.xlsx`, 'autre')).statusCode).toBe(404)
    expect((await a.serveur.inject({ method: 'GET', url: `/chat/conversations/${id}/propositions/PRO-1/arbitrage.xlsx` })).statusCode).toBe(401)
  })
})

describe('POST /chat/messages : réponse à une question de tableau', () => {
  it('refuse une clé qui n’est pas posée par le code (400) et une réponse double (409/400)', async () => {
    const a = await demarrer()
    const id = await a.creer()
    const base = { conversation: id, texte: 'milliers' }
    expect((await a.post('/chat/messages', { ...base, reponseQuestion: { lecture: 'TAB-1', question: 'QST-1', choix: 'un texte libre' } })).statusCode).toBe(400)
    const double = await a.post('/chat/messages', { ...base, reponse: { correspondance: 'COR-1', choix: { type: 'aucune' } }, reponseQuestion: { lecture: 'TAB-1', question: 'QST-1', choix: 'euros' } })
    expect(double.statusCode).toBeGreaterThanOrEqual(400)
  })
})
