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

/** Vocabulaire du mode d'échange d'un flux (une seule source de vérité, réexporté par `objets/graphe-architecture.ts`). */
export const ModeEchange = z.enum(['utilisation', 'api_synchrone', 'api_asynchrone', 'commande', 'evenement', 'batch'])
export type ModeEchange = z.infer<typeof ModeEchange>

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
  /** Technologies affichées dans la boîte (texte libre court). */
  technologies: z.string().trim().max(80).default(''),
  /** Position du coin haut gauche, en coordonnées de l'éditeur ; nulle : disposition automatique. */
  x: z.number().int().min(0).max(20_000).nullable().default(null),
  y: z.number().int().min(0).max(20_000).nullable().default(null),
})
export type ElementSchema = z.infer<typeof ElementSchema>

export const RelationSchema = z.strictObject({
  de: CleElement,
  vers: CleElement,
  libelle: z.string().trim().min(1).max(80),
  technologie: z.string().trim().max(60).default(''),
  /** Mode d'échange ; nul : non précisé. */
  mode: ModeEchange.nullable().default(null),
})
export type RelationSchema = z.infer<typeof RelationSchema>

/** Contenu proposé par l'assistant (ou saisi) : ni niveau, ni titre, ni origine, ni date (posés par le code). */
export const ContenuSchema = z.strictObject({
  elements: z.array(ElementSchema).min(1).max(MAX_ELEMENTS),
  relations: z.array(RelationSchema).max(MAX_RELATIONS),
})
export type ContenuSchema = z.infer<typeof ContenuSchema>

/** Sortie du modèle à la génération : même contenu, sans position (le modèle ne place jamais rien). */
export const ContenuAssistant = z.strictObject({
  elements: z.array(ElementSchema.omit({ x: true, y: true })).min(1).max(MAX_ELEMENTS),
  relations: ContenuSchema.shape.relations,
})
export type ContenuAssistant = z.infer<typeof ContenuAssistant>

export const SourceSchema = z.strictObject({
  niveau: NiveauSchema,
  titre: z.string().trim().min(1).max(200),
  origine: OrigineSchema,
  genereLe: DateIso,
  elements: ContenuSchema.shape.elements,
  relations: ContenuSchema.shape.relations,
  /** Face du schéma : l'actuel (fichier `.source.md`) ou la cible (fichier `.cible.source.md`). */
  face: z.enum(['actuel', 'cible']).default('actuel'),
  /** Première version de la face (origine et date), recopiée à chaque écriture ; nulle pour un fichier d'avant. */
  genese: z.strictObject({ origine: OrigineSchema, le: DateIso }).nullable().default(null),
  /** Numéro de version de la face, incrémenté à chaque enregistrement (contrôle de version). */
  revision: z.number().int().min(0).default(0),
  /**
   * Schéma propre à une application seulement (UX-E22-F08) : empreintes des flux du référentiel connus à la dernière écriture
   * (`empreinteFlux`). Un flux du référentiel absent du schéma et de cette liste est « apparu depuis » ; un flux retiré à la main n'est pas redemandé.
   */
  fluxReferentiel: z.array(z.string().max(200)).max(MAX_RELATIONS).optional(),
})
export type SourceSchema = z.infer<typeof SourceSchema>

const TYPES_INTERNES: ReadonlySet<TypeElement> = new Set<TypeElement>(['application', 'base', 'composant'])
const TYPES_PAR_NIVEAU: Readonly<Record<NiveauSchema, readonly TypeElement[]>> = {
  c1: ['systeme', 'personne', 'externe'],
  c2: ['application', 'base', 'composant', 'personne', 'externe', 'systeme'],
}

/** Libellé comparé sans tenir compte des majuscules ni des espaces (début, fin, répétés). */
export const libelleNormalise = (libelle: string): string => libelle.trim().toLowerCase().replaceAll(/\s+/g, ' ')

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
  // Schéma libre : un flux vers soi et deux flux identiques sont permis ; seule une clé inconnue est refusée.
  return relations.some((r) => !cles.has(r.de) || !cles.has(r.vers)) ? ['relation_inconnue'] : []
}

// --- Disposition : géométrie unique, dessinée par le front (SVG) et par le service de rendu (pptx, png) -------------

export const NoeudDispose = z.strictObject({
  cle: CleElement, nom: z.string(), type: TypeElement, description: z.string(), interne: z.boolean(),
  technologies: z.string().default(''),
  /** Application du référentiel liée à la boîte (calques de la fiche), nul pour une boîte libre ; le service de rendu l'ignore. */
  application: AppId.nullable().default(null),
  x: z.number().int(), y: z.number().int(), l: z.number().int(), h: z.number().int(),
})
export const LienDispose = z.strictObject({
  de: CleElement, vers: CleElement, libelle: z.string(), technologie: z.string(),
  mode: ModeEchange.nullable().default(null),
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

/** Boîtes de la disposition automatique. */
const L = 220
const H = 92
/** Boîtes de l'éditeur (disposition aux positions enregistrées), lues aussi par le front. */
export const LARGEUR_BOITE_EDITEUR = 190
export const HAUTEUR_BOITE_EDITEUR = 88
/** Pas d'alignement des positions de l'éditeur. */
export const PAS_EDITEUR = 10
/** Cadre du système étudié (C2) en disposition manuelle : marge autour des boîtes, bandeau du titre, largeur minimale. */
const MARGE_CADRE_EDITEUR = 28
const BANDEAU_CADRE_EDITEUR = 44
const LARGEUR_MIN_CADRE_EDITEUR = 400
const ECART_X = 240
const ECART_Y = 64
/** Écarts supplémentaires essayés entre les externes d'une même colonne, jusqu'à ce qu'aucun flux ne traverse une boîte. */
const ECARTS_EXTERNES = [0, 40, 80, 120, 160, 220, 280, 360]
/** Écarts supplémentaires essayés entre la zone interne et les externes de droite. */
const ECARTS_LARGEUR_EXTERNES = [0, 80, 160, 260]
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

/** Coordonnée entière non négative (le service de rendu refuse les coordonnées négatives). */
const positif = (v: number): number => Math.max(0, Math.round(v))

/** Contournement : un point de passage au-dessus ou au-dessous, de plus en plus loin, jusqu'à dégager les deux segments. */
const lienContourne = (
  base: Pick<LienDispose, 'de' | 'vers' | 'libelle' | 'technologie' | 'mode'>, a: NoeudDispose, b: NoeudDispose,
  milieu: readonly [number, number], nx: number, ny: number, traverse: (px: number, py: number, qx: number, qy: number) => boolean,
): LienDispose | null => {
  for (const d of [90, -90, 170, -170, 250, -250]) {
    const v: [number, number] = [milieu[0] + nx * d, milieu[1] + ny * d]
    const [a1x, a1y] = bord(a, v[0], v[1])
    const [b2x, b2y] = bord(b, v[0], v[1])
    if (v[0] < 0 || v[1] < 0) continue // le service de rendu n'accepte que des coordonnées positives
    if (!traverse(a1x, a1y, v[0], v[1]) && !traverse(v[0], v[1], b2x, b2y)) {
      return {
        ...base, x1: positif(a1x), y1: positif(a1y), x2: positif(b2x), y2: positif(b2y),
        via: { x: positif(v[0]), y: positif(v[1]) }, lx: positif(v[0]), ly: positif(v[1]),
      }
    }
  }
  return null
}

/** Flux d'une boîte vers elle-même : boucle par un point de passage au-dessus du coin haut droit (départ au bord haut, arrivée au bord droit). */
const lienBoucle = (r: SourceSchema['relations'][number], a: NoeudDispose, rang: number): LienDispose => {
  const decal = rang * 18
  const via = { x: positif(a.x + a.l + 24 + decal), y: positif(a.y - 24 - decal) }
  return {
    de: r.de, vers: r.vers, libelle: r.libelle, technologie: r.technologie, mode: r.mode,
    x1: positif(a.x + a.l - 30 - decal), y1: positif(a.y), x2: positif(a.x + a.l), y2: positif(a.y + 30 + decal),
    via, lx: via.x, ly: via.y,
  }
}

/** Lien entre deux nœuds posés, décalé perpendiculairement (`rang` parmi `total` relations de la même paire `p`-`q`). */
const lienDispose = (
  r: SourceSchema['relations'][number], a: NoeudDispose, b: NoeudDispose, p: NoeudDispose, q: NoeudDispose,
  rang: number, total: number, noeuds: readonly NoeudDispose[],
): LienDispose => {
  const dx = q.x + q.l / 2 - (p.x + p.l / 2)
  const dy = q.y + q.h / 2 - (p.y + p.h / 2)
  const n = Math.hypot(dx, dy) || 1
  const decal = (rang - (total - 1) / 2) * 18
  const ox = (-dy / n) * decal
  const oy = (dx / n) * decal
  const ca: [number, number] = [a.x + a.l / 2 + ox, a.y + a.h / 2 + oy]
  const cb: [number, number] = [b.x + b.l / 2 + ox, b.y + b.h / 2 + oy]
  const autres = noeuds.filter((m) => m !== a && m !== b).map((m) => reduit(m, 6))
  const traverse = (px: number, py: number, qx: number, qy: number): boolean => autres.some((o) => coupe(px, py, qx, qy, o))
  const [x1, y1] = bord(a, cb[0], cb[1])
  const [x2, y2] = bord(b, ca[0], ca[1])
  const milieu: [number, number] = [(x1 + x2) / 2 + ox, (y1 + y2) / 2 + oy]
  const direct = { x1: x1 + ox, y1: y1 + oy, x2: x2 + ox, y2: y2 + oy }
  const base = { de: r.de, vers: r.vers, libelle: r.libelle, technologie: r.technologie, mode: r.mode }
  const contourne = traverse(direct.x1, direct.y1, direct.x2, direct.y2) ? lienContourne(base, a, b, milieu, -dy / n, dx / n, traverse) : null
  return contourne ?? {
    ...base, x1: positif(direct.x1), y1: positif(direct.y1), x2: positif(direct.x2), y2: positif(direct.y2),
    via: null, lx: positif(milieu[0]), ly: positif(milieu[1]),
  }
}

/**
 * Liens entre les nœuds posés : décalage perpendiculaire par paire de nœuds, pour que deux relations entre les mêmes formes
 * restent lisibles ; contournement des formes traversées. Partagé par la disposition automatique et la disposition manuelle.
 */
const liensDe = (relations: SourceSchema['relations'], noeuds: readonly NoeudDispose[]): LienDispose[] => {
  const par = new Map(noeuds.map((n) => [n.cle, n]))
  const groupes = new Map<string, number>()
  const cleDePaire = (de: string, vers: string): string => (de < vers ? `${de}|${vers}` : `${vers}|${de}`)
  return relations.flatMap((r): LienDispose[] => {
    const a = par.get(r.de)
    const b = par.get(r.vers)
    if (a === undefined || b === undefined) return []
    const [p, q] = r.de < r.vers ? [a, b] : [b, a]
    const k = cleDePaire(r.de, r.vers)
    const rang = groupes.get(k) ?? 0
    groupes.set(k, rang + 1)
    if (a === b) return [lienBoucle(r, a, rang)]
    const total = relations.filter((s) => cleDePaire(s.de, s.vers) === k).length
    return [lienDispose(r, a, b, p, q, rang, total, noeuds)]
  })
}

/**
 * Disposition déterministe : externes qui initient à gauche, zone interne au centre (colonnes par couches d'appel),
 * externes qui reçoivent à droite ; relations en segments droits ancrés au bord des formes. Supposée cohérente
 * (`erreursSchema` vide) : une relation vers une clé inconnue est ignorée.
 */
export const disposer = (source: Pick<SourceSchema, 'niveau' | 'elements' | 'relations'>): Disposition => {
  // Les externes s'écartent (en hauteur, puis en largeur) tant qu'un flux serait mal tracé ; à défaut, la disposition qui en compte le moins.
  let meilleure: { d: Disposition; mauvais: number } | null = null
  for (const largeur of ECARTS_LARGEUR_EXTERNES) {
    for (const extra of ECARTS_EXTERNES) {
      const d = disposerAvec(source, extra, largeur)
      const mauvais = d.liens.filter((l) => traverseUneBoite(l, d.noeuds)).length
      if (mauvais === 0) return d
      if (meilleure === null || mauvais < meilleure.mauvais) meilleure = { d, mauvais }
    }
  }
  return (meilleure ?? { d: disposerAvec(source, 0, 0) }).d
}

/** Emprise de l'étiquette d'un flux (libellé et technologie, mêmes mesures que la toile de l'éditeur : 7,4 px par caractère, 34 px de haut). */
const etiquetteDe = (l: LienDispose): Rect => {
  const l0 = Math.max(l.libelle.length, l.technologie.length + 16) * 7.4 + 22
  return { x: l.lx - l0 / 2, y: l.ly - 17, l: l0, h: 34 }
}
const seRecouvrent = (a: Rect, b: Rect): boolean => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * Le lien est-il mal tracé ? Contourné (le front trace des segments droits), traversant une autre boîte, ou portant une étiquette qui
 * mord sur une boîte (celles du front font 190 × 88 aux positions des nœuds). Une boucle (flux vers soi) est normale.
 */
const traverseUneBoite = (l: LienDispose, noeuds: readonly NoeudDispose[]): boolean => {
  if (l.de === l.vers) return false
  if (l.via !== null) return true
  const etiquette = etiquetteDe(l)
  return noeuds.some((n) => (n.cle !== l.de && n.cle !== l.vers && coupe(l.x1, l.y1, l.x2, l.y2, reduit(n, 6)))
    || seRecouvrent(etiquette, { x: n.x - 8, y: n.y - 8, l: LARGEUR_BOITE_EDITEUR + 16, h: HAUTEUR_BOITE_EDITEUR + 16 }))
}

const disposerAvec = (source: Pick<SourceSchema, 'niveau' | 'elements' | 'relations'>, extra: number, extraLargeur: number): Disposition => {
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

  const haut = (n: number, ecart = ECART_Y): number => (n === 0 ? 0 : n * H + (n - 1) * ecart)
  const cadre = niveau === 'c2'
  const hInterne = Math.max(0, ...colonnes.map((c) => haut(c.length))) + (cadre ? 2 * PAD + BANDEAU : 0)
  const contenu = Math.max(haut(gauche.length), haut(droite.length, ECART_Y + extra), hInterne)
  const margeCadre = cadre ? 2 * PAD : 0
  const lInterne = nbCouches === 0 ? 0 : nbCouches * L + (nbCouches - 1) * ECART_X + margeCadre

  const noeuds: NoeudDispose[] = []
  const poser = (e: ElementSchema, x: number, y: number): void => {
    noeuds.push({ cle: e.cle, nom: e.nom, type: e.type, description: e.description, interne: interne(e), technologies: e.technologies, application: e.application, x: Math.round(x), y: Math.round(y), l: L, h: H })
  }
  const colonne = (liste: ElementSchema[], x: number, zoneY: number, zoneH: number, ecart = ECART_Y): void => {
    liste.forEach((e, i) => poser(e, x, zoneY + (zoneH - haut(liste.length, ecart)) / 2 + i * (H + ecart)))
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
    x += ECART_X + extraLargeur
    colonne(droite, x, MARGE, contenu, ECART_Y + extra)
    x += L
  }
  const perimetre = cadre && nbCouches > 0 ? { x: Math.round(xInterne), y: Math.round(yCadre), l: lInterne, h: Math.round(hInterne) } : null

  const liens = liensDe(relations, noeuds)

  return { largeur: Math.round(x + MARGE), hauteur: Math.round(contenu + 2 * MARGE), noeuds, perimetre, liens }
}

// --- Disposition aux positions enregistrées (éditeur) ------------------------------------------------------------------

const aimanter = (v: number): number => Math.round(v / PAS_EDITEUR) * PAS_EDITEUR
const bornePosition = (v: number): number => Math.min(20_000, Math.max(0, v))

type Positionnee = { readonly x: number; readonly y: number }
type PositionLibre = { readonly x: number | null; readonly y: number | null }
const estPlacee = (e: PositionLibre): e is Positionnee => e.x !== null && e.y !== null

/** Case libre pour une nouvelle boîte : sous la plus basse, alignée sur la première (règle de l'éditeur). */
export const emplacementLibre = (contenu: { readonly elements: readonly PositionLibre[] }): { x: number; y: number } => {
  const placees = contenu.elements.filter(estPlacee)
  if (placees.length === 0) return { x: 60, y: 60 }
  return {
    x: bornePosition(aimanter(Math.min(...placees.map((e) => e.x)))),
    y: bornePosition(aimanter(Math.max(...placees.map((e) => e.y)) + HAUTEUR_BOITE_EDITEUR + 50)),
  }
}

/** Cadre en pointillés du système étudié (C2) autour des boîtes internes, positions de l'éditeur. */
const cadreManuel = (niveau: NiveauSchema, internes: readonly Positionnee[]): Rect | null => {
  if (niveau !== 'c2' || internes.length === 0) return null
  const x0 = Math.min(...internes.map((d) => d.x)) - MARGE_CADRE_EDITEUR
  const droite = Math.max(Math.max(...internes.map((d) => d.x)) + LARGEUR_BOITE_EDITEUR + MARGE_CADRE_EDITEUR, x0 + LARGEUR_MIN_CADRE_EDITEUR)
  const y0 = Math.min(...internes.map((d) => d.y)) - BANDEAU_CADRE_EDITEUR
  const bas = Math.max(...internes.map((d) => d.y)) + HAUTEUR_BOITE_EDITEUR + MARGE_CADRE_EDITEUR
  // Un cadre qui sortirait de la page (boîte près du bord) est rogné à 0 : le service de rendu refuse les coordonnées négatives.
  return { x: Math.max(0, x0), y: Math.max(0, y0), l: droite - Math.max(0, x0), h: bas - Math.max(0, y0) }
}

/**
 * Disposition aux positions enregistrées : boîtes de l'éditeur (190 × 88) là où l'architecte les a posées, les boîtes sans
 * position sous la plus basse ; mêmes liens que la disposition automatique ; cadre du système étudié en C2.
 */
export const disposerManuel = (source: Pick<SourceSchema, 'niveau' | 'elements' | 'relations'>): Disposition => {
  const { niveau, elements, relations } = source
  // Positions retenues : celles de l'éditeur ; une boîte sans position se pose sous la plus basse, dans l'ordre des éléments.
  const retenues: Positionnee[] = elements.flatMap((e) => (estPlacee(e) ? [{ x: e.x, y: e.y }] : []))
  const noeuds: NoeudDispose[] = elements.map((e) => {
    const pos: Positionnee = estPlacee(e) ? { x: e.x, y: e.y } : emplacementLibre({ elements: retenues })
    if (!estPlacee(e)) retenues.push(pos)
    return {
      cle: e.cle, nom: e.nom, type: e.type, description: e.description, interne: estInterne(niveau, e.type), technologies: e.technologies, application: e.application,
      x: pos.x, y: pos.y, l: LARGEUR_BOITE_EDITEUR, h: HAUTEUR_BOITE_EDITEUR,
    }
  })
  const perimetre = cadreManuel(niveau, noeuds.filter((n) => n.interne))
  const droite = Math.max(0, ...noeuds.map((n) => n.x + n.l), perimetre === null ? 0 : perimetre.x + perimetre.l)
  const bas = Math.max(0, ...noeuds.map((n) => n.y + n.h), perimetre === null ? 0 : perimetre.y + perimetre.h)
  return { largeur: droite + MARGE, hauteur: bas + MARGE, noeuds, perimetre, liens: liensDe(relations, noeuds) }
}

/** Disposition d'une source : aux positions enregistrées si au moins une boîte est placée, sinon automatique. */
export const dispositionDe = (source: Pick<SourceSchema, 'niveau' | 'elements' | 'relations'>): Disposition =>
  source.elements.some((e) => estPlacee(e)) ? disposerManuel(source) : disposer(source)
