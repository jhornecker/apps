// Dessin statique des barres de la maquette (aucune logique métier : les valeurs sont écrites dans la page).
function dessiner(svg, colonnes, opts) {
  const L = 640, H = 270, G = 56, HAUT = 14, BAS = 30, zone = H - HAUT - BAS, pas = (L - G) / colonnes.length, lb = pas * 0.6
  const max = Math.max(opts.max, ...colonnes.map(c => c.s.reduce((a, s) => a + s[1], 0)))
  const y = v => HAUT + zone - v * zone / max
  let h = `<defs><pattern id="voile" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="trait-voile"/></pattern></defs>`
  for (const f of [0, .5, 1]) h += `<line class="grad" x1="${G}" x2="${L}" y1="${y(max*f)}" y2="${y(max*f)}"/><text class="axe" x="${G-6}" y="${y(max*f)+4}" text-anchor="end">${opts.fmt(max*f)}</text>`
  colonnes.forEach((c, i) => {
    const x = G + i * pas + (pas - lb) / 2
    let cum = 0
    h += `<g class="${c.estompee ? 'estompee' : ''} ${c.alerte ? 'alerte' : ''}">`
    if (c.actif) h += `<rect class="actif" x="${G + i*pas}" y="${HAUT}" width="${pas}" height="${zone}"/>`
    for (const [classe, v, hachure] of c.s) { if (!v) continue; cum += v; const r = `x="${x}" y="${y(cum)}" width="${lb}" height="${v*zone/max}"`; h += `<rect class="seg ${classe}" ${r}/>`; if (hachure) h += `<rect class="voile" ${r}/>` }
    h += `<text class="axe" x="${x+lb/2}" y="${H-10}" text-anchor="middle">${c.l}</text></g>`
  })
  if (opts.repere) h += `<line class="${opts.repereClasse || 'repere'}" x1="${G}" x2="${L}" y1="${y(opts.repere)}" y2="${y(opts.repere)}"/>`
  h += `<line class="zero" x1="${G}" x2="${L}" y1="${y(0)}" y2="${y(0)}"/>`
  h += `<line class="sep" x1="${G+4*pas}" x2="${G+4*pas}" y1="${HAUT}" y2="${H-BAS}"/><text class="axe" x="${G+4*pas+4}" y="${HAUT+10}">exercice suivant</text>`
  svg.setAttribute('viewBox', `0 0 ${L} ${H}`); svg.innerHTML = h
}
