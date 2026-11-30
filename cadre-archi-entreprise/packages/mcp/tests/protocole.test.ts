import { describe, expect, it } from 'vitest'
import { demarrer, objets } from './aide.ts'

type Rep = { jsonrpc: string; id: unknown; result?: Record<string, unknown>; error?: { code: number; message: string } }

describe('protocole MCP de bout en bout (gestionnaire réel, jetons signés)', () => {
  it('initialize négocie la version et annonce les outils ; la notification initialized n\'a pas de réponse', async () => {
    const a = await demarrer()
    const r = await a.avec({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })
    expect(r.statusCode).toBe(200)
    expect(r.headers['content-type']).toContain('application/json')
    expect(r.json<Rep>().result).toMatchObject({ protocolVersion: '2025-03-26', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'cadre-mcp' } })
    // Version inconnue : le serveur propose la sienne.
    const inconnue = await a.avec({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } })
    expect(inconnue.json<Rep>().result).toMatchObject({ protocolVersion: '2025-06-18' })
    const notif = await a.avec({ jsonrpc: '2.0', method: 'notifications/initialized' })
    expect(notif.statusCode).toBe(202)
    expect(notif.body).toBe('')
  })

  it('ping, tools/list puis tools/call nominal : la fiche est rendue en donnée délimitée', async () => {
    const a = await demarrer()
    await a.poser(objets.adr({ titre: 'Choix du SaaS' }))
    expect((await a.avec({ jsonrpc: '2.0', id: 1, method: 'ping' })).json<Rep>().result).toEqual({})
    const liste = (await a.avec(a.liste(2))).json<Rep>().result as { tools: { name: string }[] }
    expect(liste.tools.map((t) => t.name)).toContain('lire_fiche')
    const r = (await a.avec(a.appel(3, 'lire_fiche', { id: 'ADR-001' }))).json<Rep>()
    const res = r.result as { isError: boolean; content: { type: string; text: string }[] }
    expect(res.isError).toBe(false)
    expect(res.content[0]?.type).toBe('text')
    expect(res.content[0]?.text).toMatch(/^<donnee nom="resultat_lire_fiche">\n/)
    expect(res.content[0]?.text).toContain('Choix du SaaS')
  })

  it('erreurs standard : méthode inconnue, JSON invalide, requête invalide, paramètres invalides', async () => {
    const a = await demarrer()
    expect((await a.avec({ jsonrpc: '2.0', id: 1, method: 'resources/list' })).json<Rep>().error?.code).toBe(-32601)
    const mal = await a.avec('{pas du json')
    expect(mal.statusCode).toBe(400)
    expect(mal.json<Rep>().error?.code).toBe(-32700)
    const invalide = await a.avec({ jsonrpc: '1.0', id: 1, method: 'ping' })
    expect(invalide.json<Rep>().error?.code).toBe(-32600)
    const champ = await a.avec({ jsonrpc: '2.0', id: 1, method: 'ping', extra: true })
    expect(champ.json<Rep>().error?.code).toBe(-32600)
    expect((await a.avec({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 12 } })).json<Rep>().error?.code).toBe(-32602)
    expect((await a.avec({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'lire_fiche', arguments: { id: '../../etc/passwd' } } })).json<Rep>().error?.code).toBe(-32602)
    expect((await a.avec('42')).json<Rep>().error?.code).toBe(-32600)
  })

  it('outil inconnu ou hors périmètre : -32601 « outil inconnu »', async () => {
    const a = await demarrer()
    for (const nom of ['supprimer_tout', 'proposer_creation', 'matrice_gaps', 'lire_schema', 'consulter_connaissance']) {
      expect((await a.avec(a.appel(1, nom))).json<Rep>().error, nom).toEqual({ code: -32601, message: 'outil inconnu' })
    }
  })

  it('traite un lot (≤ 10) dans l\'ordre, ignore les notifications, refuse un lot trop gros ou vide', async () => {
    const a = await demarrer()
    const lot = await a.avec([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }, a.liste(3)])
    expect(lot.statusCode).toBe(200)
    expect(lot.json<Rep[]>().map((x) => x.id)).toEqual([1, 3])
    const dix = await a.avec(Array.from({ length: 10 }, (_, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'ping' })))
    expect(dix.json<Rep[]>()).toHaveLength(10)
    const onze = await a.avec(Array.from({ length: 11 }, (_, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'ping' })))
    expect(onze.statusCode).toBe(400)
    expect(onze.json<Rep>().error?.code).toBe(-32600)
    expect((await a.avec([])).statusCode).toBe(400)
    // Un lot de notifications seulement : 202, sans corps.
    expect((await a.avec([{ jsonrpc: '2.0', method: 'notifications/initialized' }])).statusCode).toBe(202)
  })

  it('GET et DELETE sur /mcp : 405 (pas de flux ni de session en v1)', async () => {
    const a = await demarrer()
    const jeton = await a.jeton(['g-lec'])
    for (const method of ['GET', 'DELETE'] as const) {
      const r = await a.serveur.inject({ method, url: '/mcp', headers: { authorization: `Bearer ${jeton}` } })
      expect(r.statusCode).toBe(405)
      expect(r.headers['allow']).toBe('POST')
    }
  })

  it('refuse un autre content-type (415) et pose les en-têtes de sécurité, sans CORS', async () => {
    const a = await demarrer()
    const jeton = await a.jeton(['g-lec'])
    const r = await a.serveur.inject({ method: 'POST', url: '/mcp', headers: { authorization: `Bearer ${jeton}`, 'content-type': 'text/plain' }, payload: 'x' })
    expect(r.statusCode).toBe(415)
    const ok = await a.avec({ jsonrpc: '2.0', id: 1, method: 'ping' })
    expect(ok.headers['content-security-policy']).toContain("default-src 'none'")
    expect(ok.headers['x-content-type-options']).toBe('nosniff')
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(Object.keys(ok.headers).filter((h) => h.startsWith('access-control-'))).toEqual([])
  })
})
