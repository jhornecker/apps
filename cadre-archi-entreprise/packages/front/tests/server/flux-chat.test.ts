// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp, createRouter, getRequestHeader, getRequestURL, getCookie, toNodeListener } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * Le relais du BFF pour `POST /api/chat/messages` est testé de bout en bout : un faux API émet des événements espacés dans le
 * temps ; le BFF doit les transmettre au fur et à mesure (pas de mise en mémoire de la réponse entière), refuser avant le flux
 * quand la session ou le CSRF ne passent pas, et rendre une erreur JSON de l'API telle quelle.
 */
const serveurs: Server[] = []
const ecouter = (s: Server): Promise<number> => new Promise((ok) => { s.listen(0, '127.0.0.1', () => { serveurs.push(s); ok((s.address() as AddressInfo).port) }) })
afterEach(async () => {
  for (const s of serveurs.splice(0)) await new Promise<void>((ok) => { s.closeAllConnections(); s.close(() => ok()) })
  vi.unstubAllGlobals()
})

const monterBff = async (amont: { port: number }, comportement: { refus?: { statut: number; corps: unknown }; sansJeton?: boolean } = {}) => {
  const vus: { entetes: Record<string, string | undefined>; corps: string }[] = []
  vi.stubGlobal('defineEventHandler', (f: unknown) => f)
  vi.stubGlobal('useBff', () => ({
    controlerEcriture: async () => comportement.refus,
    jetonPourApi: async () => (comportement.sansJeton === true ? undefined : { jeton: 'JETON-ACCES' }),
    terminerSession: async () => undefined,
  }))
  vi.stubGlobal('versRequeteBff', (event: Parameters<typeof getRequestURL>[0]) => ({
    methode: event.method, url: getRequestURL(event), cookie: (n: string) => getCookie(event, n), entete: (n: string) => getRequestHeader(event, n),
  }))
  vi.stubGlobal('useRuntimeConfig', () => ({ apiUrl: `http://127.0.0.1:${String(amont.port)}`, delaiChatMs: 5000, delaiApiMs: 1000, delaiCommandesMs: 2000, documentsTailleMax: 1_000_000, importTailleMax: 1_000_000 }))
  const { default: gestionnaire } = await import('../../server/api/[...chemin]')
  const app = createApp()
  const routeur = createRouter()
  routeur.use('/api/**:chemin', gestionnaire as never)
  app.use(routeur)
  const s = createServer(toNodeListener(app))
  const port = await ecouter(s)
  return { port, vus }
}

const pause = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms))

describe('relais en flux de POST /api/chat/messages', () => {
  it('transmet les événements au fur et à mesure, avec le jeton d\'accès, sans mettre la réponse en mémoire', async () => {
    const recus: string[] = []
    const amont = createServer((req, res) => {
      recus.push(`${req.method ?? ''} ${req.url ?? ''} auth=${req.headers.authorization ?? ''} cookie=${req.headers.cookie ?? ''}`)
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' })
      res.write('event: debut\ndata: {"type":"debut"}\n\n')
      setTimeout(() => { res.write('event: texte\ndata: {"type":"texte","fragment":"Bonjour"}\n\n') }, 400)
      setTimeout(() => { res.write('event: fin\ndata: {"type":"fin","degrade":false}\n\n'); res.end() }, 800)
    })
    const bff = await monterBff({ port: await ecouter(amont) })
    const debut = Date.now()
    const r = await fetch(`http://127.0.0.1:${String(bff.port)}/api/chat/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: 'cadre_session=secret' }, body: JSON.stringify({ conversation: 'CNV-0123456789ab', texte: 'x' }),
    })
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toContain('text/event-stream')
    expect(r.headers.get('cache-control')).toContain('no-store')
    expect(r.headers.get('x-accel-buffering')).toBe('no')
    const lecteur = r.body?.getReader()
    const premier = await lecteur?.read()
    const delaiPremier = Date.now() - debut
    expect(new TextDecoder().decode(premier?.value)).toContain('event: debut')
    // Le premier événement arrive bien avant la fin du tour (800 ms) : le flux n'est pas bufférisé.
    expect(delaiPremier).toBeLessThan(350)
    let reste = ''
    for (;;) {
      const lu = await lecteur?.read()
      if (lu === undefined || lu.done) break
      reste += new TextDecoder().decode(lu.value)
    }
    expect(reste).toContain('Bonjour')
    expect(reste).toContain('"type":"fin"')
    // Le jeton d'accès part vers l'API ; le cookie du navigateur, jamais.
    expect(recus[0]).toBe('POST /chat/messages auth=Bearer JETON-ACCES cookie=')
  })

  it('une erreur JSON de l\'API (409, 404…) est rendue telle quelle, pas comme un flux', async () => {
    const amont = createServer((_req, res) => {
      res.writeHead(409, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ erreur: { code: 'etat_incompatible' } }))
    })
    const bff = await monterBff({ port: await ecouter(amont) })
    const r = await fetch(`http://127.0.0.1:${String(bff.port)}/api/chat/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    expect(r.status).toBe(409)
    expect(r.headers.get('content-type')).toContain('application/json')
    expect(await r.json()).toEqual({ erreur: { code: 'etat_incompatible' } })
  })

  it('refuse avant tout appel de l\'API quand le CSRF ou la session ne passent pas', async () => {
    let appels = 0
    const amont = createServer((_req, res) => { appels++; res.end('{}') })
    const port = await ecouter(amont)
    const csrf = await monterBff({ port }, { refus: { statut: 403, corps: { erreur: 'csrf' } } })
    expect((await fetch(`http://127.0.0.1:${String(csrf.port)}/api/chat/messages`, { method: 'POST', body: '{}' })).status).toBe(403)
    const session = await monterBff({ port }, { sansJeton: true })
    expect((await fetch(`http://127.0.0.1:${String(session.port)}/api/chat/messages`, { method: 'POST', body: '{}' })).status).toBe(401)
    expect(appels).toBe(0)
  })

  it('abandonne l\'amont quand le navigateur part', async () => {
    let amontFerme = false
    const amont = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write('event: debut\ndata: {}\n\n')
      req.on('close', () => { amontFerme = true })
      res.on('close', () => { amontFerme = true })
    })
    const bff = await monterBff({ port: await ecouter(amont) })
    const controleur = new AbortController()
    const r = await fetch(`http://127.0.0.1:${String(bff.port)}/api/chat/messages`, { method: 'POST', body: '{}', signal: controleur.signal })
    await r.body?.getReader().read()
    controleur.abort()
    for (let i = 0; i < 20 && !amontFerme; i++) await pause(50)
    expect(amontFerme).toBe(true)
  })
})
