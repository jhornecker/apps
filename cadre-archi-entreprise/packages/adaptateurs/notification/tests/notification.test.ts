import { ConfigurationMemoire, Secret } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { creerNotification, NotificationAucune, NotificationGraph, NotificationSmtp } from '../src/index.ts'

const MAIL = { destinataire: 'a@client.fr', sujet: '[Cadre] 1 alerte', texte: 'ADR-001 · Titre\nhttps://cadre/fiches/ADR-001' }

type Appel = { url: string; init: RequestInit }
const faux = (reponses: Array<{ status: number; json?: unknown } | 'reseau'>) => {
  const appels: Appel[] = []
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    appels.push({ url: String(url), init: init ?? {} })
    const r = reponses.shift()
    if (r === undefined || r === 'reseau') throw new Error('réseau')
    return new Response(JSON.stringify(r.json ?? {}), { status: r.status })
  }) as typeof fetch
  return { f, appels }
}
const graph = (f: typeof fetch) =>
  new NotificationGraph({ tenant: 'tenant.onmicrosoft.com', clientId: 'cid', clientSecret: new Secret('S3CRET'), expediteur: 'cadre@client.fr', fetch: f })
const JETON = { status: 200, json: { access_token: 'tok', expires_in: 3600 } }

describe('NotificationGraph', () => {
  it('obtient un jeton puis envoie un texte brut, sans copie dans les éléments envoyés', async () => {
    const { f, appels } = faux([JETON, { status: 202 }])
    expect((await graph(f).envoyer(MAIL)).ok).toBe(true)
    expect(appels[0]?.url).toBe('https://login.microsoftonline.com/tenant.onmicrosoft.com/oauth2/v2.0/token')
    expect(appels[1]?.url).toBe('https://graph.microsoft.com/v1.0/users/cadre%40client.fr/sendMail')
    const corps = JSON.parse(appels[1]?.init.body as string)
    expect(corps).toMatchObject({ message: { body: { contentType: 'Text' }, toRecipients: [{ emailAddress: { address: 'a@client.fr' } }] }, saveToSentItems: false })
  })

  it('réutilise le jeton ; un 401 le renouvelle une fois', async () => {
    const { f, appels } = faux([JETON, { status: 202 }, { status: 202 }])
    const g = graph(f)
    await g.envoyer(MAIL)
    await g.envoyer(MAIL)
    expect(appels.filter((a) => a.url.includes('oauth2'))).toHaveLength(1)
    const r = faux([JETON, { status: 401 }, JETON, { status: 202 }])
    expect((await graph(r.f).envoyer(MAIL)).ok).toBe(true)
  })

  it('classe les erreurs : 400 refusé, 5xx / réseau / jeton refusé indisponible', async () => {
    expect(await graph(faux([JETON, { status: 400 }]).f).envoyer(MAIL)).toEqual({ ok: false, erreur: { code: 'notification_refusee' } })
    expect(await graph(faux([JETON, { status: 404 }]).f).envoyer(MAIL)).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
    expect(await graph(faux([JETON, { status: 503 }]).f).envoyer(MAIL)).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
    expect(await graph(faux([JETON, 'reseau']).f).envoyer(MAIL)).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
    expect(await graph(faux([{ status: 401 }]).f).envoyer(MAIL)).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
  })

  it('le secret ne figure ni dans les erreurs ni dans l\'URL ; tenant invalide refusé', async () => {
    const { f, appels } = faux([JETON, { status: 400 }])
    const r = await graph(f).envoyer(MAIL)
    expect(JSON.stringify(r)).not.toContain('S3CRET')
    expect(appels.every((a) => !a.url.includes('S3CRET'))).toBe(true)
    expect(() => new NotificationGraph({ tenant: '../x', clientId: 'c', clientSecret: new Secret('s'), expediteur: 'a@b.fr' })).toThrow()
  })
})

describe('NotificationSmtp', () => {
  const smtp = (sendMail: (m: unknown) => Promise<unknown>) =>
    new NotificationSmtp({ hote: 'smtp.client.fr', port: 587, tlsImplicite: false, expediteur: 'cadre@client.fr', transport: { sendMail } })

  it('envoie from, to, subject, text', async () => {
    const recus: unknown[] = []
    expect((await smtp(async (m) => recus.push(m)).envoyer(MAIL)).ok).toBe(true)
    expect(recus[0]).toEqual({ from: 'cadre@client.fr', to: 'a@client.fr', subject: MAIL.sujet, text: MAIL.texte })
  })

  it('refuse un sujet ou une adresse portant un saut de ligne (injection d\'en-tête)', async () => {
    let appele = false
    const s = smtp(async () => { appele = true })
    expect((await s.envoyer({ ...MAIL, sujet: 'x\r\nBcc: z@z.fr' })).ok).toBe(false)
    expect((await s.envoyer({ ...MAIL, destinataire: 'a@b.fr\nBcc: z@z.fr' })).ok).toBe(false)
    expect((await s.envoyer({ ...MAIL, destinataire: 'a@b.fr, c@d.fr' })).ok).toBe(false)
    expect(appele).toBe(false)
  })

  it('classe les erreurs : 5xx refusé, réseau ou authentification indisponible', async () => {
    const echec = (e: object) => smtp(async () => { throw Object.assign(new Error('x'), e) }).envoyer(MAIL)
    expect(await echec({ responseCode: 550 })).toEqual({ ok: false, erreur: { code: 'notification_refusee' } })
    expect(await echec({ code: 'ECONNECTION' })).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
    expect(await echec({ code: 'EAUTH', responseCode: 535 })).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
    expect(await echec({ responseCode: 421 })).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
  })
})

describe('creerNotification', () => {
  it('aucun par défaut', async () => {
    expect(await creerNotification(new ConfigurationMemoire({}))).toBeUndefined()
    expect(await new NotificationAucune().envoyer()).toEqual({ ok: false, erreur: { code: 'notification_indisponible' } })
  })
  it('graph complet, SMTP complet', async () => {
    const g = { CADRE_NOTIFICATION_MODE: 'graph', CADRE_GRAPH_TENANT: 't.fr', CADRE_GRAPH_CLIENT_ID: 'c', CADRE_GRAPH_CLIENT_SECRET: 's', CADRE_NOTIFICATION_EXPEDITEUR: 'cadre@client.fr' }
    expect(await creerNotification(new ConfigurationMemoire(g))).toBeInstanceOf(NotificationGraph)
    const s = { CADRE_NOTIFICATION_MODE: 'smtp', CADRE_SMTP_HOTE: 'smtp.client.fr', CADRE_NOTIFICATION_EXPEDITEUR: 'cadre@client.fr' }
    expect(await creerNotification(new ConfigurationMemoire(s))).toBeInstanceOf(NotificationSmtp)
  })
  it('configuration incomplète : message sans valeur ; mode inconnu refusé', async () => {
    await expect(creerNotification(new ConfigurationMemoire({ CADRE_NOTIFICATION_MODE: 'graph', CADRE_GRAPH_CLIENT_SECRET: 'TOPSECRET' }))).rejects.toThrow(/CADRE_GRAPH_TENANT/)
    await expect(creerNotification(new ConfigurationMemoire({ CADRE_NOTIFICATION_MODE: 'graph', CADRE_GRAPH_CLIENT_SECRET: 'TOPSECRET' }))).rejects.not.toThrow(/TOPSECRET/)
    await expect(creerNotification(new ConfigurationMemoire({ CADRE_NOTIFICATION_MODE: 'pigeon' }))).rejects.toThrow()
  })
})
