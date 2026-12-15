// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { COOKIE_SESSION } from '../../server/bff/bff'
import { desceller, sceller } from '../../server/bff/cookie'
import { csrfValide, enTetesSecurite, injecterNonce, politiqueCsp, politiqueCspDeveloppement } from '../../server/bff/securite'
import { CONFIG, monter, requete } from './outils'

const connecte = async () => {
  const ctx = monter()
  const debut = await ctx.bff.connexion(requete('/auth/connexion'))
  const fin = await ctx.bff.retour(requete('/auth/retour?code=a&state=s1', debut.cookies))
  const csrf = (await ctx.bff.session(requete('/auth/session', fin.cookies))).corps as { csrf: string }
  return { ...ctx, cookies: fin.cookies, csrf: csrf.csrf }
}
const ecrire = (cookies: readonly string[], entetes: Record<string, string>, methode = 'POST') =>
  requete('/api/initiatives', cookies, methode, entetes)

describe('CSRF', () => {
  it('refuse une écriture sans jeton, avec un mauvais jeton, ou d\'une autre origine', async () => {
    const { bff, cookies, csrf } = await connecte()
    expect((await bff.controlerEcriture(ecrire(cookies, {})))?.statut).toBe(403)
    expect((await bff.controlerEcriture(ecrire(cookies, { 'x-csrf-token': 'faux' })))?.corps).toEqual({ erreur: 'csrf_invalide' })
    expect((await bff.controlerEcriture(ecrire(cookies, { 'x-csrf-token': csrf, origin: 'https://evil.test' })))?.corps).toEqual({
      erreur: 'origine_refusee',
    })
    expect((await bff.controlerEcriture(ecrire(cookies, { 'x-csrf-token': csrf, 'sec-fetch-site': 'cross-site' })))?.statut).toBe(403)
  })

  it('accepte une écriture avec le bon jeton et la bonne origine, pour toutes les méthodes d\'écriture', async () => {
    const { bff, cookies, csrf } = await connecte()
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(await bff.controlerEcriture(ecrire(cookies, { 'x-csrf-token': csrf, origin: CONFIG.urlPublique }, m))).toBeUndefined()
    }
  })

  it('UX-E34 : les quatre écritures TJM sont refusées sans jeton CSRF ou avec un mauvais jeton, acceptées avec le bon', async () => {
    const { bff, cookies, csrf } = await connecte()
    const ecritures: [string, string][] = [
      ['PATCH', '/api/daily-rates'], ['PATCH', '/api/portfolios/finance/daily-rates'], ['PATCH', '/api/teams/offshore/daily-rates'], ['POST', '/api/budget/fiscal-years/EXE-2027/inherit-daily-rates'],
    ]
    for (const [methode, chemin] of ecritures) {
      expect([chemin, (await bff.controlerEcriture(requete(chemin, cookies, methode, {})))?.corps]).toEqual([chemin, { erreur: 'csrf_invalide' }])
      expect([chemin, (await bff.controlerEcriture(requete(chemin, cookies, methode, { 'x-csrf-token': 'faux' })))?.statut]).toEqual([chemin, 403])
      expect([chemin, await bff.controlerEcriture(requete(chemin, cookies, methode, { 'x-csrf-token': csrf, origin: CONFIG.urlPublique }))]).toEqual([chemin, undefined])
    }
  })

  it('laisse passer les lectures sans jeton, mais exige une session', async () => {
    const { bff, cookies } = await connecte()
    expect(await bff.controlerEcriture(ecrire(cookies, {}, 'GET'))).toBeUndefined()
    expect((await bff.controlerEcriture(ecrire([], {}, 'GET')))?.statut).toBe(401)
  })

  it('protège aussi la déconnexion', async () => {
    const { bff, cookies, csrf, magasin } = await connecte()
    expect((await bff.deconnexion(requete('/auth/deconnexion', cookies, 'POST')))?.statut).toBe(403)
    expect(magasin.taille).toBe(1)
    expect((await bff.deconnexion(requete('/auth/deconnexion', cookies, 'POST', { 'x-csrf-token': csrf }))).statut).toBe(200)
    expect(magasin.taille).toBe(0)
  })

  it('compare à temps constant sans lever sur des longueurs différentes', () => {
    expect(csrfValide('abc', 'abcd')).toBe(false)
    expect(csrfValide(undefined, 'abc')).toBe(false)
    expect(csrfValide('abc', 'abc')).toBe(true)
  })
})

describe('cookie scellé', () => {
  const cle = CONFIG.cleSession
  it('relit une charge valide, refuse altération, autre clé, autre nom et expiration', () => {
    const c = sceller('a', { sid: 'x', exp: 2000 }, cle)
    expect(desceller('a', c, cle, 1000)).toMatchObject({ sid: 'x' })
    expect(desceller('a', `${c.slice(0, -2)}AA`, cle, 1000)).toBeUndefined()
    expect(desceller('a', c, `${cle}x`, 1000)).toBeUndefined()
    expect(desceller('b', c, cle, 1000)).toBeUndefined()
    expect(desceller('a', c, cle, 2000)).toBeUndefined()
    expect(desceller('a', 'pas-un-cookie', cle, 1000)).toBeUndefined()
  })
  it('ne laisse rien lire en clair', async () => {
    const { cookies } = await connecte()
    const valeur = (cookies.find((c) => c.startsWith(COOKIE_SESSION)) ?? '').split(';')[0] ?? ''
    expect(Buffer.from(valeur.split('=')[1] ?? '', 'base64url').toString('utf8')).not.toContain('sid')
  })
})

describe('en-têtes', () => {
  it('pose CSP, HSTS, nosniff, Referrer-Policy et aucun en-tête CORS', () => {
    const h = enTetesSecurite(true)
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(h['content-security-policy']).not.toContain('unsafe-inline')
    expect(h['strict-transport-security']).toContain('max-age=')
    expect(h['x-content-type-options']).toBe('nosniff')
    expect(h['referrer-policy']).toBe('same-origin')
    expect(Object.keys(h).filter((k) => k.startsWith('access-control-'))).toEqual([])
    expect(enTetesSecurite(false)['strict-transport-security']).toBeUndefined()
  })
  it('met le nonce sur les seuls blocs émis par Nuxt, pas sur un script injecté', () => {
    const html =
      '<head><script type="module" src="/a.js"></script><script>window.__NUXT__={}</script><style>a{}</style></head>' +
      '<body><script>alert(1)</script><style>b{}</style><script>window.__NUXT__.x=1</script></body>'
    const r = injecterNonce(html, 'N0')
    expect(r).toContain('<script type="module" src="/a.js">')
    expect(r).toContain('<script nonce="N0">window.__NUXT__={}')
    expect(r).toContain('<style nonce="N0">a{}')
    expect(r).toContain('<script>alert(1)</script><style>b{}</style>')
    expect(politiqueCsp('N0')).toContain("script-src 'self' 'nonce-N0'")
  })
})

describe('CSP en développement', () => {
  it('assouplit script et style en ligne pour nuxt dev, et rien d\'autre ; la production reste stricte', () => {
    const dev = enTetesSecurite(false, true)['content-security-policy'] ?? ''
    expect(dev).toContain("script-src 'self' 'unsafe-inline'")
    expect(dev).not.toContain('unsafe-eval')
    expect(dev).toContain("style-src 'self' 'unsafe-inline'")
    expect(dev).toContain("connect-src 'self' ws://localhost:* ws://127.0.0.1:*")
    for (const garde of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "default-src 'self'", "form-action 'self'"]) expect(dev).toContain(garde)
    // Hors des cinq directives assouplies, la CSP de développement est celle de la production, directive par directive.
    const reste = (csp: string) => csp.split('; ').filter((d) => !/^(script|style|img|font|connect)-src /.test(d)).sort()
    expect(reste(dev)).toEqual(reste(politiqueCsp()))
    const prod = enTetesSecurite(true)['content-security-policy'] ?? ''
    expect(prod).not.toContain('unsafe-inline')
    expect(prod).not.toContain('unsafe-eval')
    expect(enTetesSecurite(true, false)['content-security-policy']).toBe(politiqueCsp())
  })

  it('les autres en-têtes ne changent pas en développement', () => {
    const sansCsp = (h: Record<string, string>) => Object.fromEntries(Object.entries(h).filter(([k]) => k !== 'content-security-policy'))
    expect(sansCsp(enTetesSecurite(true, true))).toEqual(sansCsp(enTetesSecurite(true, false)))
    expect(politiqueCspDeveloppement()).not.toContain('nonce')
  })

  it('production : aucune assouplissement ; la CSP de développement n\'est jamais produite sans le drapeau', () => {
    expect(enTetesSecurite(true)['content-security-policy']).not.toMatch(/ws:|unsafe-/)
    expect(enTetesSecurite(false)['content-security-policy']).toBe(politiqueCsp())
  })
})
