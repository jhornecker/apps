/**
 * Génère le diagramme des statuts d'une décision (`docs/metamodele/statuts-decision.svg`) **depuis le domaine** : les transitions viennent
 * de `TRANSITIONS.adr`, la nature de chaque transition (clic sur le statut, décision du décideur, commande dédiée) de
 * `statutsDirects`. Les libellés d'action sont les seuls textes écrits ici. Usage : `pnpm adr:diagramme`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { statutsDirects, TRANSITIONS } from '@cadre/domaine'

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const statuts = (JSON.parse(readFileSync(join(racine, 'packages/front/locales/fr/statut.json'), 'utf8')) as { decision: Record<string, string> }).decision

type Nature = 'clic' | 'decision' | 'commande'
const naturePourTransition = (de: string, vers: string): Nature => {
  if (statutsDirects('decision', de).includes(vers)) return 'clic'
  return vers === 'acceptee' || vers === 'rejetee' ? 'decision' : 'commande'
}
const COULEUR: Record<Nature, string> = { clic: '#2f5bea', decision: '#7c4dce', commande: '#b9770e' }
type Noeud = { x: number; y: number; final?: boolean; note: string }
const NOEUDS: Record<string, Noeud> = {
  brouillon: { x: 50, y: 360, note: 'rédaction' },
  soumise: { x: 560, y: 360, note: 'à décider' },
  acceptee: { x: 1060, y: 190, note: 'en vigueur' },
  rejetee: { x: 1060, y: 530, final: true, note: 'fin' },
  remplacee: { x: 1590, y: 100, final: true, note: 'fin' },
  depreciee: { x: 1590, y: 360, final: true, note: 'fin' },
}
const L = 230
const H = 92
const TEXTES: Record<string, string[]> = {
  'brouillon>soumise': ['Soumettre', 'texte requis'],
  'soumise>brouillon': ['Retour en brouillon', 'motif requis'],
  'soumise>acceptee': ['Acceptée', 'décideur · motif'],
  'soumise>rejetee': ['Rejetée', 'décideur · motif'],
  'acceptee>remplacee': ['Remplacée', 'par une décision acceptée'],
  'acceptee>depreciee': ['Dépréciée', 'motif requis'],
}
const BOMBE: Record<string, number> = { 'brouillon>soumise': -0.5, 'soumise>brouillon': -0.5, 'acceptee>remplacee': -0.05 }

const echapper = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const noeud = (e: string): Noeud => NOEUDS[e] ?? { x: 0, y: 0, note: '' }
const centre = (e: string): { x: number; y: number } => ({ x: noeud(e).x + L / 2, y: noeud(e).y + H / 2 })
const bord = (e: string, vers: { x: number; y: number }): { x: number; y: number } => {
  const c = centre(e)
  const dx = vers.x - c.x
  const dy = vers.y - c.y
  const k = Math.min(dx === 0 ? Infinity : L / 2 / Math.abs(dx), dy === 0 ? Infinity : H / 2 / Math.abs(dy))
  return { x: c.x + dx * k, y: c.y + dy * k }
}
const pastille = (x: number, y: number, lignes: string[], couleur: string): string => {
  const largeur = Math.max(...lignes.map((l) => l.length)) * 8.4 + 26
  const hauteur = 20 + lignes.length * 20
  return `<g><rect x="${(x - largeur / 2).toFixed(0)}" y="${(y - hauteur / 2).toFixed(0)}" width="${largeur.toFixed(0)}" height="${hauteur}" rx="14" fill="#ffffff" stroke="${couleur}" stroke-width="2"/>${lignes
    .map((l, i) => `<text x="${x.toFixed(0)}" y="${(y - hauteur / 2 + 24 + i * 19).toFixed(0)}" text-anchor="middle" font-size="${i === 0 ? 16 : 13}" font-weight="${i === 0 ? 700 : 400}" fill="${i === 0 ? '#1d2433' : '#5b6475'}">${echapper(l)}</text>`)
    .join('')}</g>`
}

const aretes: string[] = []
const etiquettes: string[] = []
for (const [de, cibles] of Object.entries(TRANSITIONS.decision) as [string, readonly string[]][]) {
  for (const vers of cibles) {
    const nature: Nature = naturePourTransition(de, vers)
    const cle = `${de}>${vers}`
    const a0 = bord(de, centre(vers))
    const b0 = bord(vers, centre(de))
    const dx = b0.x - a0.x
    const dy = b0.y - a0.y
    const n = Math.hypot(dx, dy) || 1
    const courbure = (BOMBE[cle] ?? 0.04) * n
    const cx = (a0.x + b0.x) / 2 + (-dy / n) * courbure
    const cy = (a0.y + b0.y) / 2 + (dx / n) * courbure
    aretes.push(`<path d="M ${a0.x.toFixed(0)} ${a0.y.toFixed(0)} Q ${cx.toFixed(0)} ${cy.toFixed(0)} ${b0.x.toFixed(0)} ${b0.y.toFixed(0)}" fill="none" stroke="${COULEUR[nature]}" stroke-width="3" ${nature === 'decision' ? 'stroke-dasharray="9 6"' : ''} marker-end="url(#f-${nature})"/>`)
    etiquettes.push(pastille((a0.x + 2 * cx + b0.x) / 4, (a0.y + 2 * cy + b0.y) / 4, TEXTES[cle] ?? [cle], COULEUR[nature]))
  }
}

/** Boucle sur un statut : l'issue ne change pas l'état (report, complément demandé, dérogation maintenue). */
const boucle = (e: string, lignes: string[], couleur: string, haut: boolean): string => {
  const n = noeud(e)
  const x = n.x + L / 2
  const y = haut ? n.y : n.y + H
  const s = haut ? -1 : 1
  return `<path d="M ${x - 40} ${y} C ${x - 70} ${y + s * 90}, ${x + 70} ${y + s * 90}, ${x + 40} ${y}" fill="none" stroke="${couleur}" stroke-width="3" marker-end="url(#f-decision)"/>${pastille(x, y + s * 96, lignes, couleur)}`
}

const noeuds = Object.entries(NOEUDS).map(([e, n]) => `<g>
  <rect x="${n.x}" y="${n.y}" width="${L}" height="${H}" rx="18" fill="${n.final ? '#eef1f5' : '#ffffff'}" stroke="#1d2433" stroke-width="${n.final ? 2 : 3}"/>
  <text x="${n.x + L / 2}" y="${n.y + 44}" text-anchor="middle" font-size="24" font-weight="700" fill="#1d2433">${echapper(statuts[e] ?? e)}</text>
  <text x="${n.x + L / 2}" y="${n.y + 70}" text-anchor="middle" font-size="14" fill="#5b6475">${n.final ? 'état final' : echapper(n.note)}</text>
</g>`)

const marqueur = (id: string, c: string): string => `<marker id="f-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="${c}"/></marker>`
const LARGEUR = 1900
const HAUTEUR = 840
const legende = `<g transform="translate(50 720)">
  <text y="0" font-size="15" font-weight="700" fill="#5b6475" letter-spacing="0.06em">LÉGENDE</text>
  <line x1="0" y1="30" x2="60" y2="30" stroke="${COULEUR.clic}" stroke-width="3" marker-end="url(#f-clic)"/><text x="72" y="35" font-size="15" fill="#1d2433">Clic sur le statut (architecte)</text>
  <line x1="330" y1="30" x2="390" y2="30" stroke="${COULEUR.decision}" stroke-width="3" stroke-dasharray="9 6" marker-end="url(#f-decision)"/><text x="402" y="35" font-size="15" fill="#1d2433">Décision du décideur (séance ou hors séance), motif obligatoire</text>
  <line x1="1000" y1="30" x2="1060" y2="30" stroke="${COULEUR.commande}" stroke-width="3" marker-end="url(#f-commande)"/><text x="1072" y="35" font-size="15" fill="#1d2433">Commande dédiée</text>
  <text y="76" font-size="14" fill="#5b6475">Chaque issue et chaque transition est tracée dans l'ADR : auteur, date, de → vers, revue (ou « hors séance »), motif. Un report ou un complément demandé crée des tâches (à faire, fait, abandonnée).</text>
</g>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="${HAUTEUR}" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" font-family="Inter, system-ui, 'Segoe UI', sans-serif">
<defs>${marqueur('clic', COULEUR.clic)}${marqueur('decision', COULEUR.decision)}${marqueur('commande', COULEUR.commande)}</defs>
<rect width="100%" height="100%" fill="#f7f8fa"/>
<text x="50" y="56" font-size="28" font-weight="700" fill="#1d2433">Statuts d'un ADR</text>
${aretes.join('\n')}
${boucle('propose', ['Reporté / complément demandé', 'reste proposé · tâches obligatoires'], COULEUR.decision, false)}
${boucle('accepte', ['Dérogation maintenue', 'nouvelle date de revue'], COULEUR.decision, true)}
${noeuds.join('\n')}
${etiquettes.join('\n')}
${legende}
</svg>
`
writeFileSync(join(racine, 'docs/metamodele/statuts-decision.svg'), svg)
console.log(`diagramme des statuts de décision écrit : ${Object.values(TRANSITIONS.decision).flat().length} transitions`)
