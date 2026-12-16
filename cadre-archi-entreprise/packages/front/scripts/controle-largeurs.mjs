// Contrôle des largeurs : ouvre chaque écran de la maquette à 390 px (téléphone), 880 px (pliable ouvert) et 1100 px (petite tablette), puis chacun de ses
// onglets, et signale toute page plus large que l'écran (défilement horizontal de la page entière). Les tableaux et zones qui défilent dans leur carte sont tolérés.
//
// Usage : pnpm build:maquette, servir `.output-maquette/public` (ex. `python3 -m http.server 4310`), puis
//   node scripts/controle-largeurs.mjs [url=http://localhost:4310] [largeurs=390,880,1100]
// Playwright n'est pas une dépendance du dépôt : `npm i -g playwright` (ou un Playwright déjà installé) suffit. Code de sortie 1 s'il y a un débordement.
let chromium
try {
  ;({ chromium } = await import('playwright'))
} catch {
  // Repli : Playwright installé globalement (un `import` ne lit pas NODE_PATH).
  try {
    const { createRequire } = await import('node:module')
    const { execSync } = await import('node:child_process')
    ;({ chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`))
  } catch {
    console.error('Playwright est introuvable : installez-le (npm i -g playwright) puis relancez.')
    process.exit(2)
  }
}
const base = process.argv[2] ?? 'http://localhost:4310'
const widths = (process.argv[3] ?? '390,880,1100').split(',').map(Number)
const routes = ['flash','initiatives','roadmap','budget','arbitrage','applications','decisions','instances','enjeux','matrice-gaps','adherences','idees','capacites','donnees-maitres','nc','regles','technologies','portefeuilles','import','parametrage','sante','lots-ecriture','fiches/DEC-041','fiches/ENJ-16','fiches/NC-001','fiches/INI-001','fiches/APP-001','fiches/ADR-002'];
const mesure = ()=>{const W=document.documentElement.clientWidth;const sw=document.documentElement.scrollWidth;if(sw<=W+1)return null;const bad=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();const cs=getComputedStyle(e);if(r.width>0&&r.right>W+1&&cs.position!=='fixed'){let h=false;for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const x=getComputedStyle(a).overflowX;if(x==='auto'||x==='scroll'||x==='hidden'){h=true;break}}if(!h)bad.push(e.tagName.toLowerCase()+'.'+String(e.className.baseVal??e.className).split(' ')[0].slice(0,25)+'→'+Math.round(r.right))}}return {sw,W,bad:bad.slice(0,3)}};
(async () => {
  const b = await chromium.launch(); let n=0; let ko=0;
  for (const w of widths) {
    const c = await b.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true });
    const p = await c.newPage();
    for (const r of routes) {
      await p.goto(`${base}/#/${r}`); await p.waitForTimeout(1300);
      let i = await p.evaluate(mesure); n++; if (i) { ko++; console.log(w, r, JSON.stringify(i)) }
      // chaque onglet / section
      const tabs = await p.evaluate(()=>{const s=document.querySelector('select.section-choix');if(s)return {mode:'select',vals:[...s.options].map(o=>o.value)};return {mode:'tabs',vals:[...document.querySelectorAll('[role=tab]')].map((_,i)=>i)}});
      for (const v of tabs.vals) {
        if (tabs.mode==='select') await p.selectOption('select.section-choix', v); else { await p.evaluate((i)=>{const t=document.querySelectorAll('[role=tab]')[i]; t&&t.click()}, v); }
        await p.waitForTimeout(500);
        i = await p.evaluate(mesure); n++; if (i) { ko++; console.log(w, r, 'onglet', v, JSON.stringify(i)) }
      }
    }
    await c.close();
  }
  console.log(`${n} mesures, ${ko} débordement(s)`);
  await b.close();
  process.exit(ko > 0 ? 1 : 0);
})();
