// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { COOKIE_SESSION, diagnosticEchange, redirectionSure } from '../../server/bff/bff'
import { construireEntetesAmont, delaiAmont, enteteTelechargement, erreurAmont, limiteCorps, urlAmont } from '../../server/bff/proxy'
import { fauxOidc, JETONS, monter, requete } from './outils'

const connecter = async (retour = '/initiatives') => {
  const ctx = monter()
  const debut = await ctx.bff.connexion(requete(`/auth/connexion?retour=${encodeURIComponent(retour)}`))
  const fin = await ctx.bff.retour(requete('/auth/retour?code=abc&state=s1', debut.cookies))
  return { ...ctx, debut, fin, cookies: fin.cookies }
}

const tout = (r: { statut: number; entetes: Record<string, string>; cookies: readonly string[]; corps?: unknown }): string =>
  JSON.stringify(r)

describe('connexion OIDC', () => {
  it('IdP injoignable ou mal configuré : page dédiée sans cookie ni détail, jamais une erreur qui relancerait la connexion', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { bff } = monter(fauxOidc({ demarrer: async () => { throw Object.assign(new Error('https://idp/secret-interne'), { code: 'OAUTH_HTTP_REQUEST_FORBIDDEN' }) } }))
    const r = await bff.connexion(requete('/auth/connexion'))
    expect(r.statut).toBe(302)
    expect(r.entetes['location']).toBe('/connexion-impossible')
    expect(r.cookies).toEqual([])
    const ligne = String(journal.mock.calls[0]?.[0])
    expect(ligne).toContain('OAUTH_HTTP_REQUEST_FORBIDDEN')
    expect(ligne).not.toContain('secret-interne')
    journal.mockRestore()
  })

  it('cause journalisée contrainte : code sûr ou « inconnue » (erreur non-Error, code objet ou trop long, rien qui plante)', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    for (const jete of [undefined, null, 'texte', { code: { x: 1 } }, { code: 'A'.repeat(200) }, { code: 'a b <script>' }]) {
      const { bff } = monter(fauxOidc({ demarrer: async () => { throw jete } }))
      const r = await bff.connexion(requete('/auth/connexion'))
      expect(r.entetes['location']).toBe('/connexion-impossible')
    }
    for (const appel of journal.mock.calls) expect(JSON.parse(String(appel[0]))).toEqual({ evenement: 'connexion_impossible', cause: 'inconnue' })
    journal.mockRestore()
  })

  it('échec de l\'échange du code : journal avec les seuls codes OAuth et AADSTS, jamais le message ni le secret', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const erreur = Object.assign(new Error('secret=Byb8Q-xxx https://login/…'), {
      code: 'OAUTH_RESPONSE_BODY_ERROR', error: 'invalid_client', error_description: "AADSTS7000215: Invalid client secret provided. Trace ID: abc secret=Byb8Q-xxx",
    })
    const ctx = monter(fauxOidc({ echanger: async () => { throw erreur } }))
    const debut = await ctx.bff.connexion(requete('/auth/connexion'))
    const r = await ctx.bff.retour(requete('/auth/retour?code=x&state=s1', debut.cookies))
    expect(r.statut).toBe(302)
    expect(r.entetes['location']).toBe('/connexion-impossible?motif=echec')
    const ligne = String(journal.mock.calls.at(-1)?.[0])
    expect(JSON.parse(ligne)).toEqual({ evenement: 'connexion_refusee', cause: 'OAUTH_RESPONSE_BODY_ERROR', erreur: 'invalid_client', aadsts: 'AADSTS7000215' })
    expect(ligne).not.toMatch(/Byb8Q|Trace|login/)
    journal.mockRestore()
  })

  it('diagnosticEchange : valeurs inattendues ramenées à « inconnue », rien ne plante', () => {
    for (const x of [undefined, null, 'texte', 42, { code: { a: 1 } }, { code: 'a b' }, { error: 'Invalid Client', error_description: 12 }]) {
      expect(diagnosticEchange(x)).toEqual({ cause: 'inconnue' })
    }
    expect(diagnosticEchange({ name: 'TypeError' })).toEqual({ cause: 'TypeError' })
  })

  it('redirige vers l\'IdP avec un cookie d\'état scellé, sans rien en clair', async () => {
    const { bff } = monter()
    const r = await bff.connexion(requete('/auth/connexion'))
    expect(r.statut).toBe(302)
    expect(r.entetes['location']).toBe('https://idp.exemple.test/auth?x=1')
    const cookie = r.cookies[0] ?? ''
    expect(cookie).toMatch(/^cadre_connexion=/)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).not.toContain('verifier-secret-xyz')
  })

  it('crée une session, redirige vers l\'URL demandée et ne laisse sortir aucun jeton', async () => {
    const { debut, fin, oidc } = await connecter('/initiatives')
    expect(fin.statut).toBe(302)
    expect(fin.entetes['location']).toBe('/initiatives')
    expect(oidc.appels).toContain('echanger:s1')
    for (const r of [debut, fin]) {
      for (const secret of [JETONS.accessToken, JETONS.refreshToken ?? '', JETONS.idToken ?? '']) {
        expect(tout(r)).not.toContain(secret)
      }
    }
    const session = fin.cookies.find((c) => c.startsWith(`${COOKIE_SESSION}=`)) ?? ''
    expect(session).toMatch(/HttpOnly/)
    expect(session).toMatch(/Secure/)
    expect(session).toMatch(/SameSite=Lax/)
  })

  it('refuse un retour sans cookie d\'état, ou dont l\'échange échoue', async () => {
    const { bff } = monter()
    const sansEtat = await bff.retour(requete('/auth/retour?code=x&state=s1'))
    expect([sansEtat.statut, sansEtat.entetes['location']]).toEqual([302, '/connexion-impossible?motif=echec'])
    const ctx = monter(fauxOidc({ echanger: async () => { throw new Error('state invalide') } }))
    const debut = await ctx.bff.connexion(requete('/auth/connexion'))
    const r = await ctx.bff.retour(requete('/auth/retour?code=x&state=faux', debut.cookies))
    expect(r.statut).toBe(302)
    expect(r.cookies.join()).not.toContain('cadre_session=')
  })

  it('remplace la session à la reconnexion (pas de fixation)', async () => {
    const ctx = await connecter()
    const avant = ctx.magasin.taille
    const debut = await ctx.bff.connexion(requete('/auth/connexion'))
    await ctx.bff.retour(requete('/auth/retour?code=abc&state=s1', [...ctx.cookies, ...debut.cookies]))
    expect(avant).toBe(1)
    expect(ctx.magasin.taille).toBe(1)
  })
})

describe('redirectionSure', () => {
  it.each([
    ['/initiatives/INI-001?x=1', '/initiatives/INI-001?x=1'],
    ['//evil.test', '/'],
    ['https://evil.test', '/'],
    ['/\\evil.test', '/'],
    ['javascript:alert(1)', '/'],
    ['/a\r\nSet-Cookie: x=1', '/'],
    ['/\t/evil.test', '/'],
    ['/\u0000x', '/'],
    [null, '/'],
  ])('%s → %s', (entree, attendu) => {
    expect(redirectionSure(entree)).toBe(attendu)
  })
})

describe('session et déconnexion', () => {
  it('expose le nom et le jeton CSRF, jamais un jeton OIDC', async () => {
    const { bff, cookies } = await connecter()
    const r = await bff.session(requete('/auth/session', cookies))
    expect(r.corps).toMatchObject({ connecte: true, utilisateur: { nom: 'Alice Test' } })
    expect(r.entetes['cache-control']).toBe('no-store')
    expect(tout(r)).not.toContain('TOKEN')
    expect((await bff.session(requete('/auth/session'))).corps).toEqual({ connecte: false })
  })

  it('expire la session à son échéance', async () => {
    const { bff, cookies, t } = await connecter()
    t.s += 3601
    expect((await bff.session(requete('/auth/session', cookies))).corps).toEqual({ connecte: false })
  })

  it('détruit la session et pointe vers la fin de session de l\'IdP', async () => {
    const { bff, cookies, magasin } = await connecter()
    const csrf = ((await bff.session(requete('/auth/session', cookies))).corps as { csrf: string }).csrf
    const r = await bff.deconnexion(requete('/auth/deconnexion', cookies, 'POST', { 'x-csrf-token': csrf }))
    expect(r.corps).toEqual({ redirection: 'https://idp.exemple.test/logout' })
    expect(r.cookies[0]).toContain('Max-Age=0')
    expect(magasin.taille).toBe(0)
    expect(await bff.jetonPourApi(requete('/x', cookies))).toBeUndefined()
  })

  it('ignore un cookie altéré', async () => {
    const { bff, cookies } = await connecter()
    const faux = cookies.map((c) => c.replace(/cadre_session=(.)/, (_m, p: string) => `cadre_session=${p === 'A' ? 'B' : 'A'}`))
    expect(await bff.jetonPourApi(requete('/x', faux))).toBeUndefined()
  })
})

describe('jeton pour l\'API', () => {
  it('rend le jeton d\'accès tant qu\'il est valable', async () => {
    const { bff, cookies } = await connecter()
    expect((await bff.jetonPourApi(requete('/x', cookies)))?.jeton).toBe(JETONS.accessToken)
  })

  it('renouvelle un jeton proche de l\'échéance', async () => {
    const { bff, cookies, t, oidc } = await connecter()
    t.s = 1290
    expect((await bff.jetonPourApi(requete('/x', cookies)))?.jeton).toBe('ACCESS-RENOUVELE')
    expect(oidc.appels).toContain('renouveler')
  })

  it('détruit la session si le renouvellement échoue', async () => {
    const ctx = monter(fauxOidc({ renouveler: async () => { throw new Error('refresh expiré') } }))
    const debut = await ctx.bff.connexion(requete('/auth/connexion'))
    const fin = await ctx.bff.retour(requete('/auth/retour?code=a&state=s1', debut.cookies))
    ctx.t.s = 1290
    expect(await ctx.bff.jetonPourApi(requete('/x', fin.cookies))).toBeUndefined()
    expect(ctx.magasin.taille).toBe(0)
  })
})

describe('proxy vers l\'API', () => {
  it('ne relaie ni Cookie ni Authorization entrants, et ajoute le jeton', () => {
    const entrants: Record<string, string> = { cookie: 'cadre_session=x', authorization: 'Bearer pirate', accept: 'application/json', origin: 'https://x' }
    const h = construireEntetesAmont((n) => entrants[n], 'JETON')
    expect(h.get('authorization')).toBe('Bearer JETON')
    expect(h.get('cookie')).toBeNull()
    expect(h.get('origin')).toBeNull()
    expect(h.get('accept')).toBe('application/json')
  })

  it('refuse la remontée de chemin', () => {
    expect(urlAmont('http://api:4000', 'initiatives/INI-001', '?a=1')?.href).toBe('http://api:4000/initiatives/INI-001?a=1')
    expect(urlAmont('http://api:4000', '../secret', '')).toBeUndefined()
    expect(urlAmont('http://api:4000', 'a/%2e%2e/b', '')).toBeUndefined()
  })
})

describe('proxy : corps et téléchargements', () => {
  it('plafonne à 1 Mo, sauf le dépôt d\'un document qui suit la taille maximale (base64 compris)', () => {
    const MAX = 20 * 1024 * 1024
    expect(limiteCorps('commandes/creerInitiative', MAX)).toBe(1_048_576)
    expect(limiteCorps('commandes/deposerDossierPresente', MAX)).toBe(limiteCorps('commandes/joindreDocument', MAX))
    expect(limiteCorps('commandes/deposerDossierPresente', MAX)).toBe(Math.ceil(MAX * 1.4) + 4096)
    expect(limiteCorps('commandes/reconstruireSchemaDepuisFichier', MAX)).toBe(30 * 1024 * 1024)
    // Chemin par ressource, celui qu'envoie réellement le transport du front
    expect(limiteCorps('initiatives/INI-001/schemas/c2/rebuild-from-file', MAX)).toBe(30 * 1024 * 1024)
    expect(limiteCorps('initiatives/INI-001/schemas/c2/propose-layout', MAX)).toBe(1_048_576)
    // Import du graphe d'une donnée maître : mêmes deux formes de chemin, même plafond
    expect(limiteCorps('commandes/reconstruireCirculationDepuisFichier', MAX)).toBe(30 * 1024 * 1024)
    expect(limiteCorps('master-data/DM-01/circulation/import', MAX)).toBe(30 * 1024 * 1024)
    expect(limiteCorps('master-data/DM-01/circulation/propose-layout', MAX)).toBe(1_048_576)
    // Schéma propre à une application (UX-E22-F08) : mêmes deux formes de chemin, même plafond
    expect(limiteCorps('commandes/reconstruireSchemaApplicationDepuisFichier', MAX)).toBe(30 * 1024 * 1024)
    expect(limiteCorps('applications/APP-002/schemas/c2/rebuild-from-file', MAX)).toBe(30 * 1024 * 1024)
    expect(limiteCorps('applications/APP-002/schemas/c2/propose-layout', MAX)).toBe(1_048_576)
    expect(limiteCorps('applications/APP-002/schemas/c2', MAX)).toBe(1_048_576)
    expect(limiteCorps('commandes/joindreDocument', MAX)).toBeGreaterThan(MAX * 1.33)
    expect(limiteCorps('/commandes/joindreDocument/', MAX)).toBe(limiteCorps('commandes/joindreDocument', MAX))
    // Idéation : le document joint et le visuel d'une idée ont la même enveloppe que l'API (sinon 413 au-delà de 1 Mo dans le BFF).
    for (const c of ['commandes/joindreDocumentIdee', 'commandes/deposerIdee', 'commandes/modifierIdee']) expect(limiteCorps(c, MAX), c).toBe(limiteCorps('commandes/joindreDocument', MAX))
    expect(limiteCorps('commandes/commenterIdee', MAX)).toBe(1_048_576)
    expect(limiteCorps('commandes/joindreDocument/../creerInitiative', MAX)).toBe(1_048_576)
    expect(limiteCorps('objets/INI-001/documents', MAX)).toBe(1_048_576)
    // L'import a sa propre taille maximale.
    expect(limiteCorps('commandes/importerDocuments', MAX, 1000)).toBeLessThan(10_000)
    expect(limiteCorps('commandes/importerDocuments', 1000, MAX)).toBeGreaterThan(MAX * 1.33)
    // L'extraction par l'assistant (jusqu'à 5 documents) suit aussi la taille maximale d'import ; les autres commandes d'import restent à 1 Mo.
    expect(limiteCorps('commandes/extraireDepuisDocuments', 1000, MAX)).toBeGreaterThan(MAX * 1.33)
    expect(limiteCorps('commandes/extraireDepuisDocuments', MAX, 1000)).toBeLessThan(30_000)
    expect(limiteCorps('commandes/arbitrerObjetImporteParAdr', MAX, MAX)).toBe(1_048_576)
    // Chargement d'un jeu de données (UX-E19) : 66 Mio pour ces deux routes seulement, le délai est celui des commandes (300 s ≥ 180 s attendues).
    for (const c of ['commandes/analyserJeuDonnees', '/commandes/chargerJeuDonnees/']) expect(limiteCorps(c, MAX, MAX), c).toBe(66 * 1024 * 1024)
    expect(limiteCorps('commandes/exporterReferentiel', MAX, MAX)).toBe(1_048_576)
    expect(delaiAmont({ delaiApiMs: 30_000, delaiCommandesMs: 300_000, delaiChatMs: 600_000 }, 'POST', 'commandes/chargerJeuDonnees', false)).toBeGreaterThanOrEqual(180_000)
  })
  it('ne relaie Content-Disposition que pour un téléchargement', () => {
    expect(enteteTelechargement('attachment; filename="a.pdf"')).toBe('attachment; filename="a.pdf"')
    expect(enteteTelechargement('ATTACHMENT')).toBe('ATTACHMENT')
    expect(enteteTelechargement('inline; filename="a.pdf"')).toBeUndefined()
    expect(enteteTelechargement('attachmentx')).toBeUndefined()
    expect(enteteTelechargement(null)).toBeUndefined()
  })
})

describe('erreurAmont (API injoignable)', () => {
  it('API arrêtée : 502 api_indisponible avec le code réseau seulement', () => {
    const e = Object.assign(new TypeError('fetch failed http://127.0.0.1:4000/secret'), { cause: Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:4000'), { code: 'ECONNREFUSED' }) })
    expect(erreurAmont(e)).toEqual({ statut: 502, code: 'api_indisponible', cause: 'ECONNREFUSED' })
  })
  it('délai dépassé : 504 api_delai', () => {
    expect(erreurAmont(Object.assign(new Error('x'), { name: 'TimeoutError' }))).toEqual({ statut: 504, code: 'api_delai', cause: 'TimeoutError' })
  })
  it('valeurs inattendues : 502, cause « inconnue » ou nom sûr, jamais un message', () => {
    for (const x of [undefined, null, 'texte', 3, { cause: { code: 'a b <x>' } }]) expect(erreurAmont(x)).toEqual({ statut: 502, code: 'api_indisponible', cause: 'inconnue' })
    expect(JSON.stringify(erreurAmont(new TypeError('http://secret')))).not.toContain('secret')
  })
})

describe('flux du chat (SSE)', () => {
  it('seul POST chat/messages est relayé en flux', async () => {
    const { estFlux, CHEMIN_CHAT_FLUX } = await import('../../server/bff/proxy')
    expect(CHEMIN_CHAT_FLUX).toBe('chat/messages')
    expect(estFlux('POST', 'chat/messages')).toBe(true)
    expect(estFlux('POST', '/chat/messages/')).toBe(true)
    expect(estFlux('GET', 'chat/messages')).toBe(false)
    expect(estFlux('POST', 'chat/messages/autre')).toBe(false)
    expect(estFlux('POST', 'commandes/creerConversation')).toBe(false)
    expect(estFlux('POST', 'chat/conversations/CNV-0123456789ab')).toBe(false)
  })

  it('relaie par morceaux seulement un 200 text/event-stream ; une erreur JSON reste une réponse classique', async () => {
    const { reponseEstFlux } = await import('../../server/bff/proxy')
    expect(reponseEstFlux(200, 'text/event-stream; charset=utf-8')).toBe(true)
    expect(reponseEstFlux(200, 'application/json')).toBe(false)
    expect(reponseEstFlux(409, 'text/event-stream')).toBe(false)
    expect(reponseEstFlux(200, null)).toBe(false)
  })
})

describe('delaiAmont (proxy BFF)', () => {
  const delais = { delaiApiMs: 30_000, delaiCommandesMs: '300000', delaiChatMs: 600_000 }
  it('donne au flux du chat son délai, quelle que soit la méthode', () => {
    expect(delaiAmont(delais, 'POST', 'chat/messages', true)).toBe(600_000)
  })
  it('donne aux commandes (POST commandes/…) leur délai, lu comme un nombre', () => {
    expect(delaiAmont(delais, 'POST', 'commandes/creerInitiative', false)).toBe(300_000)
  })
  it('garde le délai de l’API pour une lecture, même sous commandes/', () => {
    expect(delaiAmont(delais, 'GET', 'commandes/creerInitiative', false)).toBe(30_000)
    expect(delaiAmont(delais, 'GET', 'objets/INI-001', false)).toBe(30_000)
  })
  it('donne aussi leur délai aux commandes sur un chemin par ressource (PATCH, DELETE, geste en POST)', () => {
    expect(delaiAmont(delais, 'PATCH', 'objets/INI-001', false)).toBe(300_000)
    expect(delaiAmont(delais, 'POST', 'decisions/adr/ADR-001/decide', false)).toBe(300_000)
    expect(delaiAmont(delais, 'DELETE', 'work-packages/INI-001-L1', false)).toBe(300_000)
  })
})
