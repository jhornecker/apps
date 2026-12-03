/* eslint-disable @typescript-eslint/no-require-imports */
/* Capture statique de l'appli : lance (à la main) l'API de démonstration (packages/api/scripts/site-statique-api.ts) et le front (nuxt dev),
 * puis visite chaque écran avec Playwright et enregistre le DOM rendu (CSS en ligne, sans script, liens vers les autres fichiers).
 * Usage : NODE_PATH=$(npm root -g) node docs/site-statique/capturer.cjs [http://localhost:3000] [http://127.0.0.1:3999] */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const FRONT = process.argv[2] ?? 'http://localhost:3000'
const API = process.argv[3] ?? 'http://127.0.0.1:3999'
const SORTIE = path.join(__dirname, 'pages')
const ROUTES = ['/flash', '/roadmap', '/planification', '/priorisation', '/initiatives', '/adherences', '/decisions', '/instances', '/scenarios', '/applications', '/matrice-gaps', '/nc', '/regles', '/enjeux', '/capacites', '/portefeuilles', '/import', '/parametrage', '/sante']
const nomFichier = (route) => (route === '/' ? 'index' : route.replace(/^\//, '').replace(/\//g, '--')) + '.html'

const main = async () => {
  fs.rmSync(SORTIE, { recursive: true, force: true })
  fs.mkdirSync(SORTIE, { recursive: true })
  const lister = async (type) => (await (await fetch(`${API}/objets?type=${type}`, { headers: { authorization: 'Bearer x' } })).json()).map((o) => o.id)
  const fiches = []
  for (const [type, n] of [['initiative', 10], ['decision', 17], ['application', 10], ['nc', 10], ['gap', 10], ['enjeu', 10], ['regle', 10], ['instance', 14], ['scenario', 10], ['capacite', 6]]) fiches.push(...(await lister(type)).slice(0, n).map((id) => `/fiches/${id}`))
  const toutes = [...ROUTES, ...fiches]
  const connus = new Set(toutes.map(nomFichier))

  const navigateur = await chromium.launch()
  const contexte = await navigateur.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'fr-FR' })
  await contexte.route((u) => u.pathname === '/auth/session', (r) => r.fulfill({ json: { connecte: true, utilisateur: { nom: 'Antoine Durand' } } }))
  await contexte.route((u) => u.pathname.startsWith('/api/'), async (r) => {
    const u = new URL(r.request().url())
    const cible = API + u.pathname.replace(/^\/api/, '') + u.search
    const rep = await fetch(cible, { method: r.request().method(), headers: { authorization: 'Bearer x', 'content-type': 'application/json' }, body: ['GET', 'HEAD'].includes(r.request().method()) ? undefined : r.request().postData() ?? undefined })
    await r.fulfill({ status: rep.status, headers: { 'content-type': rep.headers.get('content-type') ?? 'application/json' }, body: Buffer.from(await rep.arrayBuffer()) })
  })
  await contexte.route((u) => u.pathname.startsWith('/auth/csrf'), (r) => r.fulfill({ json: { jeton: 'x' } }))

  const figer = async (page, nom) => {
    const html = await page.evaluate(() => {
      document.querySelectorAll('script, link[rel=modulepreload], link[rel=preload], link[rel=prefetch], noscript, vite-error-overlay, nuxt-devtools-frame, #nuxt-devtools-container').forEach((n) => n.remove())
      // Feuilles externes : recopiées en ligne.
      document.querySelectorAll('link[rel=stylesheet]').forEach((l) => {
        const feuille = [...document.styleSheets].find((s) => s.ownerNode === l)
        if (!feuille) return
        const st = document.createElement('style')
        try { st.textContent = [...feuille.cssRules].map((r) => r.cssText).join('\n') } catch { return }
        l.replaceWith(st)
      })
      document.querySelectorAll('a[href]').forEach((a) => {
        const h = a.getAttribute('href') ?? ''
        if (h.startsWith('/') && !h.startsWith('//')) a.setAttribute('data-route', h)
      })
      return '<!doctype html>\n' + document.documentElement.outerHTML
    })
    const reecrit = html.replace(/(<a\b[^>]*?) href="(\/[^"#?]*)(?:[?#][^"]*)?"/g, (m, debut, route) => {
      const f = nomFichier(route.replace(/\/$/, '') || '/')
      return connus.has(f) ? `${debut} href="${f}"` : `${debut} href="#" title="Écran non capturé : ${route}"`
    }).replace(/<(button|input|select|textarea)\b/g, '<$1 data-statique')
    fs.writeFileSync(path.join(SORTIE, nom), reecrit)
  }

  for (const route of toutes) {
    const page = await contexte.newPage()
    try {
      await page.goto(FRONT + route, { waitUntil: 'networkidle', timeout: 60000 })
      await page.waitForTimeout(800)
      await figer(page, nomFichier(route))
      console.log('ok', route)
      if (route === '/adherences') {
        const cellule = page.locator('button[aria-label*="vers"]').filter({ hasText: /\d/ }).first()
        if (await cellule.count()) {
          await cellule.click()
          await page.waitForTimeout(500)
          await figer(page, 'adherences--popup.html')
          console.log('ok /adherences (popup)')
        }
      }
    } catch (e) {
      console.log('ÉCHEC', route, String(e).split('\n')[0])
    } finally {
      await page.close()
    }
  }
  await navigateur.close()
}
main()
