// Inventaire des tableaux restés en tableau à 390 px (hors cartes) : écran, onglet, repère DOM, lignes × colonnes.
// Usage : node scripts/inventaire-tableaux.mjs [url=http://localhost:4310]
let chromium
try { ;({ chromium } = await import('playwright')) } catch {
  const { createRequire } = await import('node:module'); const { execSync } = await import('node:child_process')
  ;({ chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`))
}
const base = process.argv[2] ?? 'http://localhost:4310'
const routes = ['flash','initiatives','roadmap','budget','arbitrage','applications','decisions','instances','enjeux','matrice-gaps','adherences','idees','capacites','donnees-maitres','nc','regles','technologies','portefeuilles','import','parametrage','sante','lots-ecriture','notation','validation','fiches/DEC-041','fiches/ENJ-16','fiches/NC-001','fiches/INI-001','fiches/APP-001','fiches/ADR-002']
const scan = () => {
  const out = []
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
  for (const t of document.querySelectorAll('table,[role=table],[role=grid]')) {
    if (!vis(t) || t.closest('.en-cartes, [data-cartes]')) continue
    const chain = []; for (let a = t.parentElement; a && a !== document.body && chain.length < 3; a = a.parentElement) { const c = String(a.className?.baseVal ?? a.className).split(' ')[0]; if (c) chain.push(c) }
    out.push({ tag: t.tagName.toLowerCase() + '.' + String(t.className?.baseVal ?? t.className).split(' ')[0], dans: chain.join('<'), l: t.querySelectorAll('tbody tr, [role=row]').length, c: (t.querySelector('tr')?.children.length ?? 0), w: Math.round(t.getBoundingClientRect().width) })
  }
  return out
}
;(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await c.newPage()
  const seen = new Set()
  const note = (r, o, l) => { for (const x of l) { const k = [r, x.tag, x.dans].join('|'); if (!seen.has(k)) { seen.add(k); console.log(r, o, JSON.stringify(x)) } } }
  for (const r of routes) {
    await p.goto(`${base}/#/${r}`); await p.waitForTimeout(1300)
    note(r, '-', await p.evaluate(scan))
    const tabs = await p.evaluate(() => { const s = document.querySelector('select.section-choix'); if (s) return { mode: 'select', vals: [...s.options].map(o => o.value) }; return { mode: 'tabs', vals: [...document.querySelectorAll('[role=tab]')].map((_, i) => i) } })
    for (const v of tabs.vals) {
      if (tabs.mode === 'select') await p.selectOption('select.section-choix', v); else await p.evaluate((i) => { document.querySelectorAll('[role=tab]')[i]?.click() }, v)
      await p.waitForTimeout(500); note(r, 'onglet ' + v, await p.evaluate(scan))
    }
  }
  await b.close()
})()
