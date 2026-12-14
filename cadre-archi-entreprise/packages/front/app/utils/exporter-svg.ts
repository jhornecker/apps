/**
 * Télécharge un graphe SVG en fichier image : les styles calculés sont recopiés sur chaque nœud, pour que le fichier garde les couleurs
 * du thème hors de l'application.
 */
export const exporterSvg = (svg: SVGSVGElement, nom: string): void => {
  const copie = svg.cloneNode(true) as SVGSVGElement
  const sources = [svg, ...svg.querySelectorAll('*')]
  const cibles = [copie, ...copie.querySelectorAll('*')]
  sources.forEach((s, i) => {
    const cs = getComputedStyle(s)
    const c = cibles[i] as SVGElement
    for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'font-size', 'font-weight', 'font-family']) c.style.setProperty(p, cs.getPropertyValue(p))
  })
  copie.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copie)], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${nom.replace(/[^\w-]+/g, '_')}.svg`
  a.click()
  URL.revokeObjectURL(url)
}
