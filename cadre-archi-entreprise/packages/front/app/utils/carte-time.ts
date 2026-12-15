import type { CodeTime } from '~/utils/capacites'
import type { PointCarte } from '~/utils/notation'

// Géométrie de la carte TIME (maquette 02, viewBox 780 × 560) : le serveur rend les notes, le rayon et le rang ; le front ne fait que placer.

export const VUE = { largeur: 780, hauteur: 560 } as const
const X0 = 70
const X1 = 760
const Y0 = 20
const Y1 = 500
/** Rayon d'une bulle aux utilisateurs inconnus (contour pointillé, taille fixe). */
export const RAYON_INCONNU = 10
/** Jeu entre deux bulles de la même case, en plus du rayon de la plus grosse. */
const MARGE_RANG = 4
/** Écart maximal au centre de la case (une case fait 138 × 84) : les bulles restent dans leur case. */
const DECALAGE_MAX = 40

export const xSante = (note: number): number => X0 + ((note - 0.5) / 5) * (X1 - X0)
export const yAdequation = (note: number): number => Y0 + ((5.9 - note) / 5.7) * (Y1 - Y0)

/** Les quatre quadrants (seuil entre 2 et 3 sur chaque axe) et la place de leur titre. */
export const quadrants = (): readonly { code: CodeTime; x: number; y: number; largeur: number; hauteur: number; titreX: number; titreY: number; bas: boolean }[] => {
  const xs = xSante(2.5)
  const ys = yAdequation(2.5)
  const q = (code: CodeTime, gauche: boolean, haut: boolean) => ({
    code,
    x: gauche ? X0 : xs,
    y: haut ? Y0 : ys,
    largeur: gauche ? xs - X0 : X1 - xs,
    hauteur: haut ? ys - Y0 : Y1 - ys,
    titreX: (gauche ? X0 : xs) + 14,
    titreY: haut ? Y0 + 24 : Y1 - 26,
    bas: !haut,
  })
  return [q('migrate', true, true), q('invest', false, true), q('eliminate', true, false), q('tolerate', false, false)]
}
export const seuils = () => ({ x: xSante(2.5), y: yAdequation(2.5), x0: X0, x1: X1, y0: Y0, y1: Y1 })
export const graduations = () => [1, 2, 3, 4, 5].map((n) => ({ n, x: xSante(n), y: yAdequation(n) }))
export const axes = () => ({ sante: { x: (X0 + X1) / 2, y: Y1 + 42 }, adequation: { x: 18, y: (Y0 + Y1) / 2 }, graduationX: Y1 + 18, graduationY: X0 - 12 })

export type Bulle = { cx: number; cy: number; r: number; inconnu: boolean; etiquette: { x: number; y: number; ancre: 'start' | 'end' | 'middle' }; revoir: { x: number; y: number }; anneau: number; decide: { x: number; y: number } }

type Placable = Pick<PointCarte, 'sante' | 'adequation' | 'rayon' | 'rang' | 'ecart'>

const formeBulle = (cx: number, cy: number, r: number, p: Placable, etiquette: Bulle['etiquette']): Bulle => ({
  cx, cy, r, inconnu: p.rayon === null,
  etiquette,
  revoir: { x: cx + r * 0.72, y: cy - r * 0.72 },
  anneau: r + 6,
  decide: { x: cx, y: cy - r - 12 },
})

/** Plusieurs bulles de mêmes notes : réparties en cercle autour du centre, étiquette tournée vers l'extérieur. */
const bulleEnCercle = (p: Placable, r: number, memeCase: readonly Placable[], k: number): Bulle => {
  const ecart = p.ecart ? 6 : 0
  const plusGros = Math.max(r, ...memeCase.map((v) => v.rayon ?? RAYON_INCONNU))
  const distance = Math.min(plusGros + MARGE_RANG, DECALAGE_MAX)
  const angle = Math.PI + (2 * Math.PI * p.rang) / k
  const cx = xSante(p.sante) + Math.round(Math.cos(angle) * distance * 10) / 10
  const cy = yAdequation(p.adequation) + Math.round(Math.sin(angle) * distance * 10) / 10
  const cos = Math.cos(angle)
  const etiquette = cos < -0.2
    ? { x: cx - r - 8 - ecart, y: cy + 1, ancre: 'end' as const }
    : cos > 0.2
      ? { x: cx + r + 8 + ecart, y: cy + 1, ancre: 'start' as const }
      : { x: cx, y: Math.sin(angle) < 0 ? cy - r - (p.ecart ? 30 : 22) : cy + r + (p.ecart ? 24 : 16), ancre: 'middle' as const }
  return formeBulle(cx, cy, r, p, etiquette)
}

/** Bulle seule : étiquette à droite ; à gauche en bord droit ; dessous quand une autre bulle de la même ligne est à moins de deux crans à droite. */
const bulleSeule = (p: Placable, r: number, voisins: readonly Placable[]): Bulle => {
  const ecart = p.ecart ? 6 : 0
  const cx = xSante(p.sante)
  const cy = yAdequation(p.adequation)
  const gauche = p.sante >= 5
  const dessous = !gauche && voisins.some((v) => v !== p && v.adequation === p.adequation && v.sante > p.sante && v.sante - p.sante <= 2)
  const etiquette = dessous
    ? { x: cx, y: cy + r + (p.ecart ? 24 : 16), ancre: 'middle' as const }
    : { x: gauche ? cx - r - 8 - ecart : cx + r + 8 + ecart, y: cy + 1, ancre: gauche ? ('end' as const) : ('start' as const) }
  return formeBulle(cx, cy, r, p, etiquette)
}

/**
 * Place une bulle : centre par les notes. Plusieurs bulles de mêmes notes (rang rendu par le serveur, distinct dans la case) se répartissent
 * en cercle autour du centre, à une distance qui écarte la plus grosse : rang 0 à gauche, étiquette tournée vers l'extérieur, pour que
 * chaque titre et chaque ID restent lisibles. Bulle seule : étiquette à droite ; à gauche en bord droit ; dessous quand une autre bulle de
 * la même ligne est à moins de deux crans à droite (l'étiquette la couvrirait).
 */
export const bulle = (p: Placable, voisins: readonly Placable[] = []): Bulle => {
  const r = p.rayon ?? RAYON_INCONNU
  const memeCase = voisins.filter((v) => v.sante === p.sante && v.adequation === p.adequation)
  const k = Math.max(memeCase.length, p.rang + 1)
  return k > 1 ? bulleEnCercle(p, r, memeCase, k) : bulleSeule(p, r, voisins)
}

/** Longueur maximale du nom court affiché dans la carte (le nom complet et le détail sont dans l'infobulle). */
export const LONGUEUR_NOM_COURT = 18

/** Nom court d'une application : le sigle entre parenthèses s'il existe, sinon le titre coupé au dernier mot entier qui tient. */
export const nomCourt = (titre: string): string => {
  const sigle = /\(([^()\s]{2,10})\)\s*$/.exec(titre)?.[1]
  if (sigle !== undefined) return sigle
  const propre = titre.replace(/\s*\([^()]*\)\s*$/, '').trim()
  if (propre.length <= LONGUEUR_NOM_COURT) return propre
  const coupe = propre.slice(0, LONGUEUR_NOM_COURT + 1)
  const mots = coupe.slice(0, coupe.lastIndexOf(' ') > 3 ? coupe.lastIndexOf(' ') : LONGUEUR_NOM_COURT)
  return `${mots.trimEnd()}…`
}

const COINS: Record<CodeTime, { santeHaute: boolean; adequationHaute: boolean }> = {
  migrate: { santeHaute: false, adequationHaute: true },
  invest: { santeHaute: true, adequationHaute: true },
  eliminate: { santeHaute: false, adequationHaute: false },
  tolerate: { santeHaute: true, adequationHaute: false },
}

/**
 * Notes servant au placement : la case DÉCIDÉE fait foi. Quand le TIME décidé diffère de la case calculée, les notes sont ramenées
 * au centre de la case décidée (1,5 ou 4), pour que la bulle y soit dessinée ; les notes d'origine restent dans l'infobulle.
 */
export const notesPlacement = (p: Pick<PointCarte, 'sante' | 'adequation' | 'decide' | 'ecart'>): { sante: number; adequation: number } => {
  if (!p.ecart || p.decide === null) return { sante: p.sante, adequation: p.adequation }
  const c = COINS[p.decide]
  const ramene = (note: number, haute: boolean): number => (haute ? (note >= 3 ? note : 4) : note <= 2 ? note : 1.5)
  return { sante: ramene(p.sante, c.santeHaute), adequation: ramene(p.adequation, c.adequationHaute) }
}

/** Jeu minimal entre deux bulles voisines après écartement. */
const JEU_BULLES = 3
const TOURS_ECARTEMENT = 60

const deplacer = (b: Bulle, dx: number, dy: number): Bulle => ({
  ...b, cx: b.cx + dx, cy: b.cy + dy,
  etiquette: { ...b.etiquette, x: b.etiquette.x + dx, y: b.etiquette.y + dy },
  revoir: { x: b.revoir.x + dx, y: b.revoir.y + dy },
  decide: { x: b.decide.x + dx, y: b.decide.y + dy },
})

/**
 * Écarte les bulles qui se chevauchent (grosses bulles de notes voisines) : chaque paire en recouvrement est repoussée de moitié chacune le long de leur axe, en gardant
 * les bulles dans le cadre. Déterministe (ordre d'entrée) ; une bulle qui n'en touche aucune autre ne bouge pas. Les notes exactes restent dans l'infobulle.
 */
export const ecarterBulles = (bulles: readonly Bulle[]): readonly Bulle[] => {
  const pos = bulles.map((x) => ({ r: x.r, cx: x.cx, cy: x.cy }))
  for (let tour = 0; tour < TOURS_ECARTEMENT; tour++) {
    let bouge = false
    pos.forEach((a, i) => {
      for (const c of pos.slice(i + 1)) {
        let dx = c.cx - a.cx
        let dy = c.cy - a.cy
        let d = Math.hypot(dx, dy)
        const mini = a.r + c.r + JEU_BULLES
        if (d >= mini) continue
        if (d < 0.01) { dx = 1; dy = 0; d = 1 }
        const pousse = (mini - d) / 2
        a.cx -= (dx / d) * pousse; a.cy -= (dy / d) * pousse
        c.cx += (dx / d) * pousse; c.cy += (dy / d) * pousse
        bouge = true
      }
    })
    for (const p of pos) {
      p.cx = Math.min(Math.max(p.cx, X0 + p.r), X1 - p.r)
      p.cy = Math.min(Math.max(p.cy, Y0 + p.r), Y1 - p.r)
    }
    if (!bouge) break
  }
  return bulles.map((x, i) => {
    const dx = Math.round(((pos[i]?.cx ?? x.cx) - x.cx) * 10) / 10
    const dy = Math.round(((pos[i]?.cy ?? x.cy) - x.cy) * 10) / 10
    return dx === 0 && dy === 0 ? x : deplacer(x, dx, dy)
  })
}
