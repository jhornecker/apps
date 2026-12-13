import { z } from 'zod'
import { AppId } from './id.ts'
import { DateIso } from './temps.ts'

/**
 * Schémas d'architecture d'une initiative (L2-E04) : C1 (contexte du système étudié) et C2 (conteneurs).
 * Ce ne sont pas des types d'objets du référentiel : la source est une pièce jointe de l'initiative.
 */
export const NIVEAUX_SCHEMA = ['c1', 'c2'] as const
export const NiveauSchema = z.enum(NIVEAUX_SCHEMA)
export type NiveauSchema = z.infer<typeof NiveauSchema>

export const TYPES_ELEMENT = ['personne', 'systeme', 'externe', 'application', 'base', 'composant'] as const
export const TypeElement = z.enum(TYPES_ELEMENT)
export type TypeElement = z.infer<typeof TypeElement>

export const ORIGINES_SCHEMA = ['assistant', 'faits', 'manuel'] as const
export const OrigineSchema = z.enum(ORIGINES_SCHEMA)

export const MAX_ELEMENTS = 40
export const MAX_RELATIONS = 80

export const CleElement = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/)

export const ElementSchema = z.strictObject({
  cle: CleElement,
  nom: z.string().trim().min(1).max(80),
  type: TypeElement,
  description: z.string().trim().max(240).default(''),
  /** Application du référentiel que l'élément représente (vérifiée par le use case), sinon nul. */
  application: AppId.nullable().default(null),
})
export type ElementSchema = z.infer<typeof ElementSchema>

export const RelationSchema = z.strictObject({
  de: CleElement,
  vers: CleElement,
  libelle: z.string().trim().min(1).max(80),
  technologie: z.string().trim().max(60).default(''),
})
export type RelationSchema = z.infer<typeof RelationSchema>

/** Contenu proposé par l'assistant (ou saisi) : ni niveau, ni titre, ni origine, ni date (posés par le code). */
export const ContenuSchema = z.strictObject({
  elements: z.array(ElementSchema).min(1).max(MAX_ELEMENTS),
  relations: z.array(RelationSchema).max(MAX_RELATIONS),
})
export type ContenuSchema = z.infer<typeof ContenuSchema>

export const SourceSchema = z.strictObject({
  niveau: NiveauSchema,
  titre: z.string().trim().min(1).max(200),
  origine: OrigineSchema,
  genereLe: DateIso,
  elements: ContenuSchema.shape.elements,
  relations: ContenuSchema.shape.relations,
})
export type SourceSchema = z.infer<typeof SourceSchema>

const TYPES_INTERNES: ReadonlySet<TypeElement> = new Set<TypeElement>(['application', 'base', 'composant'])
const TYPES_PAR_NIVEAU: Readonly<Record<NiveauSchema, readonly TypeElement[]>> = {
  c1: ['systeme', 'personne', 'externe'],
  c2: ['application', 'base', 'composant', 'personne', 'externe', 'systeme'],
}

/** Un élément est dans le périmètre du système étudié (zone interne) ou à l'extérieur. */
export const estInterne = (niveau: NiveauSchema, type: TypeElement): boolean =>
  niveau === 'c1' ? type === 'systeme' : TYPES_INTERNES.has(type)

/** Violations d'un schéma, en codes neutres (jamais de libellé). Vide : le schéma est cohérent. */
export const erreursSchema = (niveau: NiveauSchema, contenu: ContenuSchema): readonly string[] => {
  const erreurs: string[] = []
  const cles = new Set<string>()
  for (const e of contenu.elements) {
    if (cles.has(e.cle)) erreurs.push('cle_dupliquee')
    cles.add(e.cle)
    erreurs.push(...erreursElement(niveau, e))
  }
  const internes = contenu.elements.filter((e) => estInterne(niveau, e.type))
  if (niveau === 'c1' && contenu.elements.filter((e) => e.type === 'systeme').length !== 1) erreurs.push('systeme_unique')
  if (niveau === 'c2' && internes.length === 0) erreurs.push('aucun_conteneur')
  erreurs.push(...erreursRelations(contenu.relations, cles))
  return [...new Set(erreurs)]
}

const erreursElement = (niveau: NiveauSchema, e: ContenuSchema['elements'][number]): readonly string[] => [
  ...(TYPES_PAR_NIVEAU[niveau].includes(e.type) ? [] : ['type_interdit']),
  ...(e.type === 'personne' && e.application !== null ? ['application_interdite'] : []),
]

const erreursRelations = (relations: ContenuSchema['relations'], cles: ReadonlySet<string>): readonly string[] => {
  const erreurs: string[] = []
  const vues = new Set<string>()
  for (const r of relations) {
    if (!cles.has(r.de) || !cles.has(r.vers)) erreurs.push('relation_inconnue')
    if (r.de === r.vers) erreurs.push('relation_vers_soi')
    const k = `${r.de}>${r.vers}>${r.libelle}`
    if (vues.has(k)) erreurs.push('relation_dupliquee')
    vues.add(k)
  }
  return erreurs
}

// --- Disposition : géométrie unique, dessinée par le front (SVG) et par le service de rendu (pptx, png) -------------

export const NoeudDispose = z.strictObject({
  cle: CleElement, nom: z.string(), type: TypeElement, description: z.string(), interne: z.boolean(),
  x: z.number().int(), y: z.number().int(), l: z.number().int(), h: z.number().int(),
})
export const LienDispose = z.strictObject({
  de: CleElement, vers: CleElement, libelle: z.string(), technologie: z.string(),
  x1: z.number().int(), y1: z.number().int(), x2: z.number().int(), y2: z.number().int(),
  /** Point de passage quand le segment direct traverserait une autre forme : deux segments (de, via) et (via, vers). */
  via: z.strictObject({ x: z.number().int(), y: z.number().int() }).nullable(),
  /** Position du libellé (milieu du segment, ou point de passage). */
  lx: z.number().int(), ly: z.number().int(),
})
export const Disposition = z.strictObject({
  largeur: z.number().int(), hauteur: z.number().int(),
  noeuds: z.array(NoeudDispose),
  /** Cadre en pointillés du système étudié (C2 seulement). */
  perimetre: z.strictObject({ x: z.number().int(), y: z.number().int(), l: z.number().int(), h: z.number().int() }).nullable(),
  liens: z.array(LienDispose),
})
export type Disposition = z.infer<typeof Disposition>
export type NoeudDispose = z.infer<typeof NoeudDispose>
export type LienDispose = z.infer<typeof LienDispose>

const L = 220
const H = 92
const ECART_X = 120
const ECART_Y = 36
const MARGE = 40
const PAD = 28
const BANDEAU = 30

type Rect = { x: number; y: number; l: number; h: number }

/** Point du bord du rectangle `r` sur le segment qui va de son centre vers `(cx, cy)`. */
const bord = (r: Rect, cx: number, cy: number): [number, number] => {
  const mx = r.x + r.l / 2
  const my = r.y + r.h / 2
  const dx = cx - mx
  const dy = cy - my
  if (dx === 0 && dy === 0) return [mx, my]
  const t = Math.min(dx === 0 ? Infinity : r.l / 2 / Math.abs(dx), dy === 0 ? Infinity : r.h / 2 / Math.abs(dy))
  return [mx + dx * t, my + dy * t]
}

/** Le segment traverse-t-il l'intérieur du rectangle ? (Liang-Barsky) */
const coupe = (x1: number, y1: number, x2: number, y2: number, r: Rect): boolean => {
  const dx = x2 - x1
  const dy = y2 - y1
  let t0 = 0
  let t1 = 1
  const bornes: [number, number][] = [[-dx, x1 - r.x], [dx, r.x + r.l - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]
  for (const [p, q] of bornes) {
    if (p === 0) {
      if (q < 0) return false
    } else {
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
      if (t0 > t1) return false
    }
  }
  return true
}
const reduit = (n: Rect, m: number): Rect => ({ x: n.x + m, y: n.y + m, l: n.l - 2 * m, h: n.h - 2 * m })

/** Couches de la zone interne : plus long chemin des relations internes, borné (les cycles ne bouclent pas). */
const couchesInternes = (internes: readonly ElementSchema[], relations: SourceSchema['relations']): Map<string, number> => {
  const couche = new Map(internes.map((e) => [e.cle, 0]))
  for (let tour = 0; tour < internes.length; tour++) {
    for (const r of relations) {
      const a = couche.get(r.de)
      const b = couche.get(r.vers)
      if (a !== undefined && b !== undefined && b < a + 1 && a + 1 < internes.length) couche.set(r.vers, a + 1)
    }
  }
  return couche
}

/** Contournement : un point de passage au-dessus ou au-dessous, de plus en plus loin, jusqu'à dégager les deux segments. */
const lienContourne = (
  base: Pick<LienDispose, 'de' | 'vers' | 'libelle' | 'technologie'>, a: NoeudDispose, b: NoeudDispose,
  milieu: readonly [number, number], nx: number, ny: number, traverse: (px: number, py: number, qx: number, qy: number) => boolean,
): LienDispose | null => {
  for (const d of [90, -90, 170, -170, 250, -250]) {
    const v: [number, number] = [milieu[0] + nx * d, milieu[1] + ny * d]
    const [a1x, a1y] = bord(a, v[0], v[1])
    const [b2x, b2y] = bord(b, v[0], v[1])
    if (!traverse(a1x, a1y, v[0], v[1]) && !traverse(v[0], v[1], b2x, b2y)) {
      return {
        ...base, x1: Math.round(a1x), y1: Math.round(a1y), x2: Math.round(b2x), y2: Math.round(b2y),
        via: { x: Math.round(v[0]), y: Math.round(v[1]) }, lx: Math.round(v[0]), ly: Math.round(v[1]),
      }
    }
  }
  return null
}

/** Lien entre deux nœuds posés, décalé perpendiculairement (`rang` parmi `total` relations de la même paire `p`-`q`). */
const lienDispose = (
  r: SourceSchema['relations'][number], a: NoeudDispose, b: NoeudDispose, p: NoeudDispose, q: NoeudDispose,
  rang: number, total: number, noeuds: readonly NoeudDispose[],
): LienDispose => {
  const dx = q.x + L / 2 - (p.x + L / 2)
  const dy = q.y + H / 2 - (p.y + H / 2)
  const n = Math.hypot(dx, dy) || 1
  const decal = (rang - (total - 1) / 2) * 18
  const ox = (-dy / n) * decal
  const oy = (dx / n) * decal
  const ca: [number, number] = [a.x + L / 2 + ox, a.y + H / 2 + oy]
  const cb: [number, number] = [b.x + L / 2 + ox, b.y + H / 2 + oy]
  const autres = noeuds.filter((m) => m !== a && m !== b).map((m) => reduit(m, 6))
  const traverse = (px: number, py: number, qx: number, qy: number): boolean => autres.some((o) => coupe(px, py, qx, qy, o))
  const [x1, y1] = bord(a, cb[0], cb[1])
  const [x2, y2] = bord(b, ca[0], ca[1])
  const milieu: [number, number] = [(x1 + x2) / 2 + ox, (y1 + y2) / 2 + oy]
  const direct = { x1: x1 + ox, y1: y1 + oy, x2: x2 + ox, y2: y2 + oy }
  const base = { de: r.de, vers: r.vers, libelle: r.libelle, technologie: r.technologie }
  const contourne = traverse(direct.x1, direct.y1, direct.x2, direct.y2) ? lienContourne(base, a, b, milieu, -dy / n, dx / n, traverse) : null
  return contourne ?? {
    ...base, x1: Math.round(direct.x1), y1: Math.round(direct.y1), x2: Math.round(direct.x2), y2: Math.round(direct.y2),
    via: null, lx: Math.round(milieu[0]), ly: Math.round(milieu[1]),
  }
}

/**
 * Disposition déterministe : externes qui initient à gauche, zone interne au centre (colonnes par couches d'appel),
 * externes qui reçoivent à droite ; relations en segments droits ancrés au bord des formes. Supposée cohérente
 * (`erreursSchema` vide) : une relation vers une clé inconnue est ignorée.
 */
export const disposer = (source: Pick<SourceSchema, 'niveau' | 'elements' | 'relations'>): Disposition => {
  const { niveau, elements, relations } = source
  const interne = (e: ElementSchema): boolean => estInterne(niveau, e.type)
  const internes = elements.filter(interne)
  const externes = elements.filter((e) => !interne(e))
  const estInt = new Set(internes.map((e) => e.cle))

  // Externe à gauche s'il initie plus de relations vers l'interne qu'il n'en reçoit, ou si c'est une personne.
  const score = (cle: string): number =>
    relations.reduce((n, r) => n + (r.de === cle && estInt.has(r.vers) ? 1 : 0) - (r.vers === cle && estInt.has(r.de) ? 1 : 0), 0)
  const gauche = externes.filter((e) => e.type === 'personne' || score(e.cle) > 0)
  const droite = externes.filter((e) => !gauche.includes(e))

  // Couches de la zone interne : plus long chemin des relations internes, borné (les cycles ne bouclent pas).
  const couche = couchesInternes(internes, relations)
  const nbCouches = internes.length === 0 ? 0 : Math.max(...couche.values()) + 1
  const colonnes: ElementSchema[][] = Array.from({ length: nbCouches }, (_, c) => internes.filter((e) => couche.get(e.cle) === c))

  const haut = (n: number): number => (n === 0 ? 0 : n * H + (n - 1) * ECART_Y)
  const cadre = niveau === 'c2'
  const hInterne = Math.max(0, ...colonnes.map((c) => haut(c.length))) + (cadre ? 2 * PAD + BANDEAU : 0)
  const contenu = Math.max(haut(gauche.length), haut(droite.length), hInterne)
  const margeCadre = cadre ? 2 * PAD : 0
  const lInterne = nbCouches === 0 ? 0 : nbCouches * L + (nbCouches - 1) * ECART_X + margeCadre

  const noeuds: NoeudDispose[] = []
  const poser = (e: ElementSchema, x: number, y: number): void => {
    noeuds.push({ cle: e.cle, nom: e.nom, type: e.type, description: e.description, interne: interne(e), x: Math.round(x), y: Math.round(y), l: L, h: H })
  }
  const colonne = (liste: ElementSchema[], x: number, zoneY: number, zoneH: number): void => {
    liste.forEach((e, i) => poser(e, x, zoneY + (zoneH - haut(liste.length)) / 2 + i * (H + ECART_Y)))
  }

  let x = MARGE
  colonne(gauche, x, MARGE, contenu)
  if (gauche.length > 0) x += L + ECART_X
  const xInterne = x
  const yCadre = MARGE + (contenu - hInterne) / 2
  const dedans = cadre ? PAD : 0
  colonnes.forEach((c, i) => colonne(c, xInterne + dedans + i * (L + ECART_X), yCadre + (cadre ? PAD + BANDEAU : 0), hInterne - (cadre ? 2 * PAD + BANDEAU : 0)))
  x += lInterne
  if (droite.length > 0) {
    x += ECART_X
    colonne(droite, x, MARGE, contenu)
    x += L
  }
  const perimetre = cadre && nbCouches > 0 ? { x: Math.round(xInterne), y: Math.round(yCadre), l: lInterne, h: Math.round(hInterne) } : null

  // Relations : décalage perpendiculaire par paire de nœuds, pour que deux relations entre les mêmes formes restent lisibles.
  const par = new Map(noeuds.map((n) => [n.cle, n]))
  const groupes = new Map<string, number>()
  const liens = relations.flatMap((r): LienDispose[] => {
    const a = par.get(r.de)
    const b = par.get(r.vers)
    if (a === undefined || b === undefined) return []
    const [p, q] = r.de < r.vers ? [a, b] : [b, a]
    const k = `${p.cle}|${q.cle}`
    const rang = groupes.get(k) ?? 0
    groupes.set(k, rang + 1)
    const total = relations.filter((s) => [s.de, s.vers].sort((x, y) => Number(x > y) - Number(x < y)).join('|') === k).length
    return [lienDispose(r, a, b, p, q, rang, total, noeuds)]
  })

  return { largeur: Math.round(x + MARGE), hauteur: Math.round(contenu + 2 * MARGE), noeuds, perimetre, liens }
}
