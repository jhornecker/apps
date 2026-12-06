/**
 * Génère le schéma du métamodèle (`docs/metamodele/metamodele.svg`) **à partir du domaine** : types d'objets, cycles de vie,
 * liens typés (couples autorisés et attributs). Rien n'est écrit à la main : si le domaine change, on régénère.
 * Usage : `pnpm metamodele:generer` ; le PNG se rend ensuite depuis le SVG (voir docs/metamodele/README.md).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COUPLES, Lien, TRANSITIONS, TYPES_OBJET, type TypeObjet } from '@cadre/domaine'

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const lire = (f: string): Record<string, Record<string, string>> => JSON.parse(readFileSync(join(racine, 'packages/front/locales/fr', f), 'utf8')) as Record<string, Record<string, string>>
const statuts = lire('statut.json')
const types = (JSON.parse(readFileSync(join(racine, 'packages/front/locales/fr/fiche.json'), 'utf8')) as { type: Record<string, string> }).type

const ATTRIBUTS: Record<string, string[]> = {}
for (const o of Lien.options) ATTRIBUTS[o.shape.type.value] = Object.keys(o.shape).filter((k) => k !== 'type' && k !== 'cible')

type Noeud = { x: number; y: number; couleur: string; famille: string; id: string }
const L = 330
const NOEUDS: Record<TypeObjet, Noeud> = {
  enjeu: { x: 40, y: 70, couleur: '#2f7d6d', famille: 'Cible', id: 'ENJ-nn' },
  capacite: { x: 640, y: 70, couleur: '#2f7d6d', famille: 'Cible', id: 'CAP-nn' },
  gap: { x: 40, y: 330, couleur: '#2f7d6d', famille: 'Cible', id: 'G-nn' },
  initiative: { x: 40, y: 620, couleur: '#2f5bea', famille: 'Démarche', id: 'INI-nnn' },
  instance: { x: 40, y: 990, couleur: '#b9770e', famille: 'Démarche', id: 'INS-nn' },
  decision: { x: 640, y: 780, couleur: '#2f5bea', famille: 'Démarche', id: 'DEC-nnn' },
  application: { x: 1180, y: 70, couleur: '#2f7d6d', famille: 'Référentiel', id: 'APP-nnn' },
  regle: { x: 1180, y: 430, couleur: '#7c4dce', famille: 'Référentiel', id: 'REG-FAM-nn' },
  nc: { x: 1180, y: 840, couleur: '#c93c3c', famille: 'Démarche', id: 'NC-nnn' },
  scenario: { x: 640, y: 1090, couleur: '#2f5bea', famille: 'Démarche', id: 'SCN-nnn' },
  exercice: { x: 1180, y: 1090, couleur: '#b9770e', famille: 'Budget', id: 'EXE-aaaa' },
  technologie: { x: 1720, y: 70, couleur: '#2f7d6d', famille: 'Référentiel', id: 'TEC-nnn' },
  evaluation: { x: 1720, y: 400, couleur: '#6b4fbb', famille: 'Démarche', id: 'EVA-nnn' },
}
const echapper = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const hauteurDe = (t: TypeObjet): number => 120 + Math.ceil(Object.keys(TRANSITIONS[t]).length / 3) * 24

/** Découpe une liste de statuts en lignes de ~38 caractères. */
const lignes = (mots: string[]): string[] => {
  const sortie: string[] = []
  let ligne = ''
  for (const m of mots) {
    if ((ligne + ' › ' + m).length > 34 && ligne !== '') { sortie.push(ligne); ligne = m } else ligne = ligne === '' ? m : `${ligne} › ${m}`
  }
  return ligne === '' ? sortie : [...sortie, ligne]
}

const centre = (t: TypeObjet): { x: number; y: number; h: number } => ({ x: NOEUDS[t].x + L / 2, y: NOEUDS[t].y + hauteurDe(t) / 2, h: hauteurDe(t) })
/** Point où le segment centre→centre sort du rectangle de `t`. */
const bord = (t: TypeObjet, vers: { x: number; y: number }): { x: number; y: number } => {
  const c = centre(t)
  const dx = vers.x - c.x
  const dy = vers.y - c.y
  const echelle = Math.min(dx === 0 ? Infinity : (L / 2) / Math.abs(dx), dy === 0 ? Infinity : (c.h / 2) / Math.abs(dy))
  return { x: c.x + dx * echelle, y: c.y + dy * echelle }
}

/** Réglages fins de la mise en page : sens et ampleur de la courbure, position de l'étiquette le long du lien (0 à 1). */
const BOMBE: Record<string, number> = { 'initiative>application>touche': -1.6, 'decision>application>modifie': -1.2, 'nc>gap>remediee_par': 1.2, 'nc>initiative>concerne': 2.6, 'initiative>regle>evaluee_sur': 0.6 }
const POSITION: Record<string, number> = { 'decision>nc>accepte': 0.5, 'nc>application>concerne': 0.32, 'decision>application>modifie': 0.62, 'nc>gap>remediee_par': 0.3, 'nc>initiative>concerne': 0.5, 'initiative>regle>evaluee_sur': 0.35, 'adr>initiative>decide_pour': 0.55, 'adr>revue>inscrit_a': 0.5 }

const parties: string[] = []
const aretes: string[] = []
const etiquettes: string[] = []
const vus = new Map<string, number>()
for (const [s, l, c] of COUPLES) {
  const cs = centre(s)
  const cc = centre(c)
  const rang = vus.get(`${s}>${c}`) ?? 0
  vus.set(`${s}>${c}`, rang + 1)
  if (s === c) {
    const n = NOEUDS[s]
    const x = n.x + L
    const y = n.y + 30
    aretes.push(`<path d="M ${x} ${y} C ${x + 90} ${y - 30}, ${x + 90} ${y + 80}, ${x} ${y + 60}" fill="none" stroke="#5b6475" stroke-width="2.4" marker-end="url(#fleche)"/>`)
    etiquettes.push(etiquette(x + 96, y + 34, l, 'start'))
    continue
  }
  const a = bord(s, cc)
  const b = bord(c, cs)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const norme = Math.hypot(dx, dy) || 1
  // Courbe : le point de contrôle s'écarte de la droite, plus pour les liens parallèles ou de sens opposés, pour éviter les chevauchements.
  const sens = COUPLES.some(([s2, , c2]) => s2 === c && c2 === s) ? 1 : 0
  const courbure = (rang === 0 ? 0.1 : 0.28) * norme * (sens === 1 ? 1.4 : 1) * (BOMBE[`${s}>${c}>${l}`] ?? 1)
  const cx = (a.x + b.x) / 2 + (-dy / norme) * courbure
  const cy = (a.y + b.y) / 2 + (dx / norme) * courbure
  aretes.push(`<path d="M ${a.x.toFixed(0)} ${a.y.toFixed(0)} Q ${cx.toFixed(0)} ${cy.toFixed(0)} ${b.x.toFixed(0)} ${b.y.toFixed(0)}" fill="none" stroke="#5b6475" stroke-width="2.4" marker-end="url(#fleche)"/>`)
  const t = POSITION[`${s}>${c}>${l}`] ?? 0.5
  const px = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x
  const py = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cy + t * t * b.y
  etiquettes.push(etiquette(px, py, l, 'middle'))
}

function etiquette(x: number, y: number, lien: string, ancre: 'middle' | 'start'): string {
  const attr = ATTRIBUTS[lien] ?? []
  const detail = attr.join(', ')
  // Nom du lien en gras, attributs dessous : l'étiquette reste étroite et ne recouvre pas les boîtes.
  const largeur = Math.max(lien.length * 9.2, detail.length * 7.4) + 26
  const hauteur = detail === '' ? 30 : 48
  const x0 = ancre === 'middle' ? x - largeur / 2 : x
  const haut = y - hauteur / 2
  const texteDetail = detail === '' ? '' : `<text x="${(x0 + largeur / 2).toFixed(0)}" y="${(haut + 38).toFixed(0)}" text-anchor="middle" font-size="13" fill="#5b6475">${echapper(detail)}</text>`
  return `<g><rect x="${x0.toFixed(0)}" y="${haut.toFixed(0)}" width="${largeur.toFixed(0)}" height="${hauteur}" rx="15" fill="#ffffff" stroke="#c4cad6"/><text x="${(x0 + largeur / 2).toFixed(0)}" y="${(haut + 20).toFixed(0)}" text-anchor="middle" font-size="16" font-weight="700" fill="#1d2433">${echapper(lien)}</text>${texteDetail}</g>`
}

for (const [t, n] of Object.entries(NOEUDS) as [TypeObjet, Noeud][]) {
  const h = hauteurDe(t)
  const etats = lignes(Object.keys(TRANSITIONS[t]).map((s) => statuts[t]?.[s] ?? s))
  parties.push(`<g>
  <rect x="${n.x}" y="${n.y}" width="${L}" height="${h}" rx="16" fill="#ffffff" stroke="${n.couleur}" stroke-width="3"/>
  <rect x="${n.x}" y="${n.y}" width="${L}" height="46" rx="16" fill="${n.couleur}"/>
  <rect x="${n.x}" y="${n.y + 30}" width="${L}" height="16" fill="${n.couleur}"/>
  <text x="${n.x + 18}" y="${n.y + 31}" font-size="22" font-weight="700" fill="#ffffff">${echapper(types[t] ?? t)}</text>
  <text x="${n.x + L - 16}" y="${n.y + 30}" font-size="14" text-anchor="end" fill="#ffffff" opacity="0.9">${echapper(n.famille)}</text>
  <text x="${n.x + 18}" y="${n.y + 72}" font-size="15" fill="#5b6475" font-family="ui-monospace, Menlo, monospace">${echapper(n.id)}</text>
  <text x="${n.x + 18}" y="${n.y + 98}" font-size="13" font-weight="700" fill="#5b6475" letter-spacing="0.06em">CYCLE DE VIE</text>
  ${etats.map((e, i) => `<text x="${n.x + 18}" y="${n.y + 120 + i * 22}" font-size="15" fill="#1d2433">${echapper(e)}</text>`).join('\n  ')}
</g>`)
}

const LARGEUR = 2090
const HAUTEUR = 1330
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="${HAUTEUR}" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" font-family="Inter, system-ui, 'Segoe UI', sans-serif">
<defs><marker id="fleche" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#5b6475"/></marker></defs>
<rect width="100%" height="100%" fill="#f7f8fa"/>
<text x="60" y="36" font-size="28" font-weight="700" fill="#1d2433">Métamodèle de Cadre</text>
<text x="420" y="36" font-size="16" fill="#5b6475">${TYPES_OBJET.length} types d'objets · cycles de vie · liens typés (le lien est porté par l'objet source ; attributs sous le nom du lien)</text>
${aretes.join('\n')}
${parties.join('\n')}
${etiquettes.join('\n')}
</svg>
`
writeFileSync(join(racine, 'docs/metamodele/metamodele.svg'), svg)
console.log(`métamodèle écrit : ${COUPLES.length} couples de liens, ${TYPES_OBJET.length} types`)
