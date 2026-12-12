import type { InitiativeOrdonneeApi, OrdreConstructionApi } from '~/utils/adherences'

/**
 * MAQUETTE SEULEMENT (vue « ordre de construction », route serveur pas encore servie). Mise en page de l'arbre : tout est calculé ici à partir des données
 * (rangées, cadres, cases, flèches déduites de `attend`, place des étiquettes de cadre), sans coordonnée en dur. Fonction pure, sans DOM : testable.
 * Les niveaux, groupes et tris viennent du serveur ; ce module ne trie ni ne regroupe, il place.
 */
export const DIM = { label: 120, carteL: 224, carteH: 88, ecart: 40, cadreX: 24, cadreHaut: 40, cadreBas: 22, rangeeEcart: 84, marge: 16, etiquetteH: 18, caractereL: 6.9 } as const

export type Carte = { id: string; titre: string; priorite: InitiativeOrdonneeApi['priorite']; demarrage: string | null; x: number; y: number; ligne: number; enConflit: boolean }
export type Cadre = { variante: 'ensemble' | 'bloque'; x: number; y: number; l: number; h: number; ligne: number; membres: string[]; etiquette: { x: number; y: number; l: number } | null }
export type Rangee = { type: 'etape' | 'bloque' | 'sans_lien'; rang: number; y: number; h: number; milieu: number }
/** `conflit` : trimestres de retard du prérequis (flèche rouge pointillée), `null` pour un lien tenu ou non daté ; `etiquette` : où poser « −n trim. ». */
export type Fleche = { de: string; vers: string; rouge: boolean; conflit: number | null; d: string; pointe: string; etiquette: Point | null }
export type Arbre = { largeur: number; hauteur: number; rangees: Rangee[]; cadres: Cadre[]; cartes: Carte[]; fleches: Fleche[] }

type Element = { cadre: 'ensemble' | 'bloque' | null; initiatives: readonly InitiativeOrdonneeApi[] }
type Ligne = { type: 'etape' | 'bloque' | 'sans_lien'; rang: number; elements: Element[] }
export type Point = { x: number; y: number }

/** Les rangées de haut en bas : les niveaux dans l'ordre, un groupe bloqué juste avant le premier niveau qui attend l'un de ses membres (à la fin sinon). */
export const lignes = (ordre: OrdreConstructionApi, avecSansLien = false): Ligne[] => {
  const res: Ligne[] = ordre.niveaux.map((n) => ({
    type: 'etape',
    rang: n.rang,
    elements: n.elements.map((e) => (e.type === 'ensemble' ? { cadre: 'ensemble', initiatives: e.initiatives } : { cadre: null, initiatives: [e.initiative] })),
  }))
  for (const b of ordre.bloques) {
    const ids = new Set(b.initiatives.map((i) => i.id))
    const pos = res.findIndex((l) => l.type === 'etape' && l.elements.some((e) => e.initiatives.some((i) => i.attend.some((a) => ids.has(a)))))
    res.splice(pos < 0 ? res.length : pos, 0, { type: 'bloque', rang: 0, elements: [{ cadre: 'bloque', initiatives: b.initiatives }] })
  }
  if (avecSansLien && ordre.sansLien.length > 0) res.push({ type: 'sans_lien', rang: 0, elements: ordre.sansLien.map((i) => ({ cadre: null, initiatives: [i] })) })
  return res
}

const bezier = (p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point => {
  const u = 1 - t
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  }
}
const n = (v: number): string => String(Math.round(v * 10) / 10)

type Arete = { de: Carte; vers: Carte }
type Disposition = { cartes: Carte[]; cadres: Cadre[]; rangees: Rangee[]; largeur: number; hauteur: number }
const HAUTEUR_RANGEE = DIM.cadreHaut + DIM.carteH + DIM.cadreBas

/** Place les cases (et le cadre éventuel) d'un élément à partir de l'abscisse `x` ; retourne l'abscisse suivante. */
const placerElement = (e: Element, x: number, y: number, ligne: number, enConflit: ReadonlySet<string>, cartes: Carte[], cadres: Cadre[]): number => {
  const nb = e.initiatives.length
  const decalage = e.cadre === null ? 0 : DIM.cadreX
  e.initiatives.forEach((ini, k) => {
    cartes.push({ id: ini.id, titre: ini.titre, priorite: ini.priorite, demarrage: ini.demarrage, x: x + decalage + k * (DIM.carteL + DIM.ecart), y: y + DIM.cadreHaut, ligne, enConflit: enConflit.has(ini.id) })
  })
  const l2 = nb * DIM.carteL + (nb - 1) * DIM.ecart + 2 * decalage
  if (e.cadre !== null) cadres.push({ variante: e.cadre, x, y, l: l2, h: HAUTEUR_RANGEE, ligne, membres: e.initiatives.map((i) => i.id), etiquette: null })
  return x + l2 + DIM.ecart
}

/** Place les rangées, les cadres et les cases. */
const disposer = (rangs: readonly Ligne[], enConflit: ReadonlySet<string>): Disposition => {
  const cartes: Carte[] = []
  const cadres: Cadre[] = []
  const rangees: Rangee[] = []
  let y = DIM.marge
  let largeur = 0
  rangs.forEach((l, ligne) => {
    let x: number = DIM.label
    for (const e of l.elements) x = placerElement(e, x, y, ligne, enConflit, cartes, cadres)
    largeur = Math.max(largeur, x - DIM.ecart)
    rangees.push({ type: l.type, rang: l.rang, y, h: HAUTEUR_RANGEE, milieu: y + DIM.cadreHaut + DIM.carteH / 2 })
    y += HAUTEUR_RANGEE + DIM.rangeeEcart
  })
  return { cartes, cadres, rangees, largeur: largeur + DIM.marge, hauteur: y - DIM.rangeeEcart + DIM.marge }
}

/** Une arête par dépendance dont le prérequis est dans la vue. */
const calculerAretes = (ordre: OrdreConstructionApi, cartes: readonly Carte[]): Arete[] => {
  const parId = new Map(cartes.map((c) => [c.id, c]))
  const aretes: Arete[] = []
  for (const ini of [...ordre.niveaux.flatMap((nv) => nv.elements.flatMap((e) => (e.type === 'ensemble' ? e.initiatives : [e.initiative]))), ...ordre.bloques.flatMap((b) => b.initiatives)]) {
    const vers = parId.get(ini.id)
    for (const a of ini.attend) {
      const de = parId.get(a)
      if (de !== undefined && vers !== undefined && de.id !== vers.id) aretes.push({ de, vers })
    }
  }
  return aretes
}

// Ports : les flèches sortantes (bord bas) et entrantes (bord haut) d'une case sont réparties sur sa largeur, dans l'ordre des abscisses de l'autre extrémité.
type Ports = { sorties: Map<string, Carte[]>; entrees: Map<string, Carte[]> }

const construirePorts = (aretes: readonly Arete[]): Ports => {
  const sorties = new Map<string, Carte[]>()
  const entrees = new Map<string, Carte[]>()
  for (const a of aretes) {
    if (a.de.ligne === a.vers.ligne) continue
    const bas = a.de.ligne < a.vers.ligne
    const cleSortie = a.de.id + (bas ? ':b' : ':h')
    const cleEntree = a.vers.id + (bas ? ':h' : ':b')
    sorties.set(cleSortie, [...(sorties.get(cleSortie) ?? []), a.vers])
    entrees.set(cleEntree, [...(entrees.get(cleEntree) ?? []), a.de])
  }
  return { sorties, entrees }
}

const abscissePort = (ports: Ports, c: Carte, bord: 'h' | 'b', sens: 'sortie' | 'entree', autre: Carte): number => {
  const liste = sens === 'sortie' ? (ports.sorties.get(`${c.id}:${bord}`) ?? []) : (ports.entrees.get(`${c.id}:${bord}`) ?? [])
  const tri = [...liste].sort((p, q) => p.x - q.x || p.id.localeCompare(q.id))
  const k = Math.max(0, tri.findIndex((e) => e.id === autre.id))
  return c.x + (DIM.carteL * (k + 1)) / (tri.length + 1)
}

/** Même rangée (boucle) : trait horizontal entre les bords latéraux, à deux hauteurs selon le sens pour que les allers et retours ne se confondent pas. */
const flecheHorizontale = (a: Arete, rouge: boolean, horizontales: Map<string, number>, echantillons: Point[]): Fleche => {
  const versDroite = a.vers.x > a.de.x
  const cle = `${a.de.ligne}:${versDroite ? 'd' : 'g'}`
  const k = horizontales.get(cle) ?? 0
  horizontales.set(cle, k + 1)
  const py = a.de.y + DIM.carteH * ((versDroite ? 0.34 : 0.66) + 0.06 * k)
  const x1 = versDroite ? a.de.x + DIM.carteL : a.de.x
  const x2 = versDroite ? a.vers.x : a.vers.x + DIM.carteL
  const s = versDroite ? 1 : -1
  for (let t = 0; t <= 1; t += 0.1) echantillons.push({ x: x1 + (x2 - x1) * t, y: py })
  return { de: a.de.id, vers: a.vers.id, rouge, conflit: null, etiquette: null, d: `M${n(x1)} ${n(py)} L${n(x2 - s * 10)} ${n(py)}`, pointe: `${n(x2)},${n(py)} ${n(x2 - s * 12)},${n(py - 6)} ${n(x2 - s * 12)},${n(py + 6)}` }
}

/** Rangées différentes : courbe de Bézier du bord de la case amont au bord de la case aval. */
const flecheCourbe = (a: Arete, rouge: boolean, ports: Ports, ecarts: ReadonlyMap<string, number>, echantillons: Point[]): Fleche => {
  const bas = a.de.ligne < a.vers.ligne
  const sx = abscissePort(ports, a.de, bas ? 'b' : 'h', 'sortie', a.vers)
  const tx = abscissePort(ports, a.vers, bas ? 'h' : 'b', 'entree', a.de)
  const sy = bas ? a.de.y + DIM.carteH : a.de.y
  const ty = bas ? a.vers.y : a.vers.y + DIM.carteH
  const s = bas ? 1 : -1
  const dy = Math.max(40, Math.abs(ty - sy) * 0.5)
  const p0 = { x: sx, y: sy }
  const p1 = { x: sx, y: sy + s * dy }
  const p2 = { x: tx, y: ty - s * dy }
  const p3 = { x: tx, y: ty - s * 10 }
  const conflit = ecarts.get(`${a.de.id}>${a.vers.id}`) ?? null
  for (let t = 0; t <= 1; t += 0.025) echantillons.push(bezier(p0, p1, p2, p3, t))
  return { de: a.de.id, vers: a.vers.id, rouge, conflit, etiquette: conflit === null ? null : bezier(p0, p1, p2, p3, 0.5), d: `M${n(sx)} ${n(sy)} C${n(p1.x)} ${n(p1.y)} ${n(p2.x)} ${n(p2.y)} ${n(p3.x)} ${n(p3.y)}`, pointe: `${n(tx)},${n(ty)} ${n(tx - 6)},${n(ty - s * 12)} ${n(tx + 6)},${n(ty - s * 12)}` }
}

/** Étiquettes de cadre : en haut du cadre, à droite par défaut ; si une flèche passe dessous, on la décale (gauche, puis tous les 12 px) jusqu'à trouver une place libre. */
const placerEtiquette = (c: Cadre, l: number, echantillons: readonly Point[]): void => {
  const haut = c.y + 8
  const libre = (x: number): number => echantillons.filter((p) => p.x > x - 10 && p.x < x + l + 10 && p.y > haut - 8 && p.y < haut + DIM.etiquetteH + 6).length
  const candidats = [c.x + c.l - 16 - l, c.x + 16]
  for (let x = c.x + 16; x + l <= c.x + c.l - 16; x += 12) candidats.push(x)
  let meilleur = candidats[0] ?? c.x + 16
  let pire = Infinity
  for (const x of candidats) {
    const nbr = libre(x)
    if (nbr < pire) {
      pire = nbr
      meilleur = x
    }
    if (nbr === 0) break
  }
  c.etiquette = { x: meilleur, y: haut + 13, l }
}

/** Place les rangées, les cadres, les cases, puis les flèches (une par dépendance dont le prérequis est dans la vue) et, enfin, les étiquettes de cadre hors des flèches. */
export const calculerArbre = (ordre: OrdreConstructionApi, largeurEtiquette: (variante: 'ensemble' | 'bloque') => number, avecSansLien = false): Arbre => {
  const enConflit = new Set(ordre.conflits.map((c) => c.aval))
  const ecarts = new Map(ordre.conflits.map((c) => [`${c.amont}>${c.aval}`, c.ecart] as const))
  const { cartes, cadres, rangees, largeur, hauteur } = disposer(lignes(ordre, avecSansLien), enConflit)
  const bloques = new Set(ordre.bloques.flatMap((b) => b.initiatives.map((i) => i.id)))
  const aretes = calculerAretes(ordre, cartes)
  const ports = construirePorts(aretes)
  const horizontales = new Map<string, number>()
  const fleches: Fleche[] = []
  const echantillons: Point[] = []
  for (const a of aretes) {
    const rouge = bloques.has(a.de.id) && bloques.has(a.vers.id) && cadres.some((c) => c.variante === 'bloque' && c.membres.includes(a.de.id) && c.membres.includes(a.vers.id))
    fleches.push(a.de.ligne === a.vers.ligne ? flecheHorizontale(a, rouge, horizontales, echantillons) : flecheCourbe(a, rouge, ports, ecarts, echantillons))
  }
  for (const c of cadres) placerEtiquette(c, largeurEtiquette(c.variante), echantillons)
  return { largeur, hauteur, rangees, cadres, cartes, fleches }
}

/** Initiatives liées à `id` (celles qu'elle attend et celles qui l'attendent), elle comprise : ce qui reste plein à la mise en évidence. */
export const liees = (arbre: Arbre, id: string): ReadonlySet<string> => {
  const res = new Set<string>([id])
  for (const f of arbre.fleches) {
    if (f.de === id) res.add(f.vers)
    if (f.vers === id) res.add(f.de)
  }
  return res
}

/** Texte tronqué à `max` caractères, avec une ellipse (le titre complet reste dans l'infobulle et dans la vue liste). */
export const tronquer = (texte: string, max: number): string => (texte.length <= max ? texte : `${texte.slice(0, Math.max(1, max - 1)).trimEnd()}…`)
