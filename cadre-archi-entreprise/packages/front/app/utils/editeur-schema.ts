import type { ElementApi, Niveau, RelationApi, VueSchemaApi } from '~/utils/schemas'

/**
 * Éditeur de schémas C1 / C2 (maquette) : état local des boîtes et des flux, contrôles de cohérence (mêmes codes que le
 * domaine, `erreursSchema`), mise en page, écart actuel / cible. Le serveur reste l'autorité : il revérifie à l'enregistrement.
 */
/** `technologies` : texte affiché dans la boîte, SIMULÉ en maquette (le serveur n'a pas ce champ). */
export type ElementEdite = ElementApi & { x: number; y: number; technologies?: string }
export type RelationEditee = RelationApi & { mode: string }
export type EtatSchema = { elements: ElementEdite[]; relations: RelationEditee[] }

export const LARGEUR = 190
export const HAUTEUR = 88
export const PAS = 10
const MAX_ELEMENTS = 40
const MAX_RELATIONS = 80

export const TYPES_PAR_NIVEAU: Readonly<Record<Niveau, readonly string[]>> = {
  c1: ['systeme', 'personne', 'externe'],
  c2: ['application', 'base', 'composant', 'personne', 'externe', 'systeme'],
}
export const TYPES_PALETTE: Readonly<Record<Niveau, readonly string[]>> = {
  c1: ['personne', 'externe'],
  c2: ['personne', 'application', 'composant', 'base', 'externe'],
}
export const MODES_ECHANGE = ['synchrone', 'asynchrone', 'evenement', 'commande', 'batch'] as const

/** Copie d'un objet sans certaines clés (positions, mode d'échange : propres à l'éditeur). */
export const sans = <T extends object, K extends keyof T>(o: T, cles: readonly K[]): Omit<T, K> =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !cles.some((c) => String(c) === k))) as Omit<T, K>

export const copie = (e: EtatSchema): EtatSchema => ({ elements: e.elements.map((x) => ({ ...x })), relations: e.relations.map((x) => ({ ...x })) })

/** Positions d'origine : celles du schéma dessiné par le serveur. */
export const depuisVue = (vue: VueSchemaApi): EtatSchema => {
  const place = new Map(vue.disposition.noeuds.map((n) => [n.cle, n]))
  return {
    elements: vue.source.elements.map((e) => ({ ...e, x: place.get(e.cle)?.x ?? 40, y: place.get(e.cle)?.y ?? 40 })),
    relations: vue.source.relations.map((r) => ({ ...r, mode: 'synchrone' })),
  }
}

export const contenuDe = (e: EtatSchema): { elements: ElementApi[]; relations: RelationApi[] } => ({
  elements: e.elements.map((el) => sans(el, ['x', 'y', 'technologies'])),
  relations: e.relations.map((r) => sans(r, ['mode'])),
})

/** Codes d'erreur neutres, ceux du domaine (jamais de libellé ici). */
export const erreursDe = (niveau: Niveau, e: EtatSchema): readonly string[] => {
  const erreurs: string[] = []
  const cles = new Set<string>()
  for (const el of e.elements) {
    if (cles.has(el.cle)) erreurs.push('cle_dupliquee')
    cles.add(el.cle)
    if (!TYPES_PAR_NIVEAU[niveau].includes(el.type)) erreurs.push('type_interdit')
    if (el.type === 'personne' && el.application !== null) erreurs.push('application_interdite')
    if (el.nom.trim() === '') erreurs.push('nom_vide')
  }
  if (niveau === 'c1' && e.elements.filter((x) => x.type === 'systeme').length !== 1) erreurs.push('systeme_unique')
  if (niveau === 'c2' && !e.elements.some((x) => ['application', 'base', 'composant'].includes(x.type))) erreurs.push('aucun_conteneur')
  if (e.elements.length > MAX_ELEMENTS) erreurs.push('trop_elements')
  if (e.relations.length > MAX_RELATIONS) erreurs.push('trop_relations')
  const vues = new Set<string>()
  for (const r of e.relations) {
    if (!cles.has(r.de) || !cles.has(r.vers)) erreurs.push('relation_inconnue')
    if (r.de === r.vers) erreurs.push('relation_vers_soi')
    if (r.libelle.trim() === '') erreurs.push('libelle_vide')
    const k = `${r.de}>${r.vers}>${r.libelle}`
    if (vues.has(k)) erreurs.push('relation_dupliquee')
    vues.add(k)
  }
  return [...new Set(erreurs)]
}

/** Erreur d'un flux avant son ajout (refus immédiat dans le panneau, sans attendre l'enregistrement). */
export const erreurNouveauFlux = (e: EtatSchema, r: RelationApi): string | null => {
  if (r.de === r.vers) return 'relation_vers_soi'
  if (r.libelle.trim() === '') return 'libelle_vide'
  if (e.relations.some((x) => x.de === r.de && x.vers === r.vers && x.libelle === r.libelle)) return 'relation_dupliquee'
  return null
}

export const cleDe = (nom: string, existantes: ReadonlySet<string>): string => {
  const base = nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24)
  const racine = /^[a-z]/.test(base) ? base : `b_${base}`.replace(/_+$/, '') || 'boite'
  let cle = racine
  for (let i = 2; existantes.has(cle); i++) cle = `${racine}_${String(i)}`
  return cle
}

export const aimanter = (v: number): number => Math.round(v / PAS) * PAS

type Rect = { x: number; y: number }
const bord = (r: Rect, cx: number, cy: number): [number, number] => {
  const mx = r.x + LARGEUR / 2
  const my = r.y + HAUTEUR / 2
  const dx = cx - mx
  const dy = cy - my
  if (dx === 0 && dy === 0) return [mx, my]
  const t = Math.min(dx === 0 ? Infinity : LARGEUR / 2 / Math.abs(dx), dy === 0 ? Infinity : HAUTEUR / 2 / Math.abs(dy))
  return [mx + dx * t, my + dy * t]
}

export type TraitFlux = { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number }
/** Segment d'un flux entre les bords de ses deux boîtes ; le libellé se pose au milieu. */
export const traitDe = (de: Rect, vers: Rect): TraitFlux => {
  const [x1, y1] = bord(de, vers.x + LARGEUR / 2, vers.y + HAUTEUR / 2)
  const [x2, y2] = bord(vers, de.x + LARGEUR / 2, de.y + HAUTEUR / 2)
  return { x1, y1, x2, y2, lx: (x1 + x2) / 2, ly: (y1 + y2) / 2 }
}

export const interne = (niveau: Niveau, type: string): boolean => (niveau === 'c1' ? type === 'systeme' : ['application', 'base', 'composant'].includes(type))

/** Cadre en pointillés du système étudié (C2) : autour des boîtes internes. */
export const cadreDe = (niveau: Niveau, e: EtatSchema): { x: number; y: number; l: number; h: number } | null => {
  if (niveau !== 'c2') return null
  const dedans = e.elements.filter((x) => interne(niveau, x.type))
  if (dedans.length === 0) return null
  const x0 = Math.min(...dedans.map((d) => d.x)) - 28
  const droite = Math.max(Math.max(...dedans.map((d) => d.x)) + LARGEUR + 28, x0 + 400)
  const y0 = Math.min(...dedans.map((d) => d.y)) - 44
  return { x: x0, y: y0, l: droite - x0, h: Math.max(...dedans.map((d) => d.y)) + HAUTEUR + 28 - y0 }
}

/** Case libre pour une nouvelle boîte : sous la plus basse, alignée sur la première. */
export const emplacementLibre = (e: EtatSchema): { x: number; y: number } => {
  if (e.elements.length === 0) return { x: 60, y: 60 }
  return { x: aimanter(Math.min(...e.elements.map((x) => x.x))), y: aimanter(Math.max(...e.elements.map((x) => x.y)) + HAUTEUR + 50) }
}

/**
 * Mise en page par zones, dans le sens des flux : personnes à gauche, système étudié au centre (empilé selon le rang des flux),
 * systèmes externes à droite. `variante` 1 : à l'horizontale (personnes en haut, externes en bas). Ne touche que `x` et `y`.
 */
export const miseEnPage = (niveau: Niveau, e: EtatSchema, variante: 0 | 1 = 0, aere = false): EtatSchema => {
  const res = copie(e)
  const rang = new Map<string, number>()
  const entrants = new Set(e.relations.map((r) => r.vers))
  const file = e.elements.filter((x) => x.type === 'personne' || !entrants.has(x.cle)).map((x) => x.cle)
  file.forEach((c) => rang.set(c, 0))
  for (let i = 0; i < file.length; i++) {
    const c = file[i] as string
    for (const r of e.relations.filter((x) => x.de === c && !rang.has(x.vers))) {
      rang.set(r.vers, (rang.get(c) ?? 0) + 1)
      file.push(r.vers)
    }
  }
  const parRang = (a: ElementEdite, b: ElementEdite): number => (rang.get(a.cle) ?? 99) - (rang.get(b.cle) ?? 99)
  const gauche = res.elements.filter((x) => x.type === 'personne').sort(parRang)
  const droite = res.elements.filter((x) => x.type === 'externe').sort(parRang)
  const centre = res.elements.filter((x) => x.type !== 'personne' && x.type !== 'externe').sort(parRang)
  const pasX = LARGEUR + (aere ? 170 : 130)
  const pasY = HAUTEUR + (aere ? 84 : 56)
  const hauteur = Math.max(centre.length, gauche.length, droite.length, 1) * pasY
  const place = (liste: ElementEdite[], x: number, y0: number, dy: number, dx: number): void =>
    liste.forEach((el, i) => { el.x = aimanter(x + i * dx); el.y = aimanter(y0 + i * dy) })
  if (variante === 0) {
    const centrer = (n: number): number => (aere ? (hauteur - n * pasY) / 2 : 0)
    place(gauche, 60, 80 + centrer(gauche.length), pasY, 0)
    place(centre, 60 + pasX, 80 + centrer(centre.length), pasY, 0)
    place(droite, 60 + 2 * pasX + 80, 80 + (hauteur - droite.length * pasY) / 2, pasY, 0)
  } else {
    const largeur = Math.max(centre.length, gauche.length, droite.length, 1) * pasX
    place(gauche, 60 + (largeur - gauche.length * pasX) / 2, 60, 0, pasX)
    place(centre, 60, 60 + pasY * 1.6, 0, pasX)
    place(droite, 60 + (largeur - droite.length * pasX) / 2, 60 + pasY * 3.2, 0, pasX)
  }
  return res
}

/** Garde-fou de la mise en page par l'assistant : mêmes boîtes, mêmes flux, seules les positions changent. */
export const memesObjets = (a: EtatSchema, b: EtatSchema): boolean =>
  JSON.stringify(contenuDe(a)) === JSON.stringify(contenuDe(b))

export type Ecart = {
  ajoutes: string[]
  retires: string[]
  flux: number
  fluxAjoutes: RelationEditee[]
  fluxRetires: RelationEditee[]
  fluxModifies: { avant: RelationEditee; apres: RelationEditee }[]
}
/** Écart cible / actuel : boîtes ajoutées et retirées par clé ; un flux de même départ et même arrivée dont le libellé ou la technologie change est « modifié ». */
export const ecartDe = (actuel: EtatSchema, cible: EtatSchema): Ecart => {
  const a = new Set(actuel.elements.map((x) => x.cle))
  const c = new Set(cible.elements.map((x) => x.cle))
  const cleFlux = (r: RelationApi): string => `${r.de}>${r.vers}>${r.libelle}>${r.technologie}`
  const paire = (r: RelationApi): string => `${r.de}>${r.vers}`
  const fa = new Set(actuel.relations.map(cleFlux))
  const fc = new Set(cible.relations.map(cleFlux))
  const nouveaux = cible.relations.filter((r) => !fa.has(cleFlux(r)))
  const anciens = actuel.relations.filter((r) => !fc.has(cleFlux(r)))
  const fluxModifies: Ecart['fluxModifies'] = []
  const fluxAjoutes: RelationEditee[] = []
  for (const apres of nouveaux) {
    const avant = anciens.find((r) => paire(r) === paire(apres) && !fluxModifies.some((m) => m.avant === r))
    if (avant === undefined) fluxAjoutes.push(apres)
    else fluxModifies.push({ avant, apres })
  }
  const fluxRetires = anciens.filter((r) => !fluxModifies.some((m) => m.avant === r))
  return {
    ajoutes: cible.elements.filter((x) => !a.has(x.cle)).map((x) => x.cle),
    retires: actuel.elements.filter((x) => !c.has(x.cle)).map((x) => x.cle),
    flux: nouveaux.length + anciens.length,
    fluxAjoutes, fluxRetires, fluxModifies,
  }
}

export type Calque = 'aucun' | 'time' | 'criticite' | 'fin_support'
export type Ton = 'ok' | 'attente' | 'ecart' | 'libre'
export type DonneesCalque = { time: string | null; criticite: string | null; fin: string | null; titre?: string }
/** Ton d'une boîte pour un calque (couleur par variable de statut, côté CSS) ; `null` si la boîte n'est pas liée au référentiel. */
export const teinteDe = (calque: Calque, v: DonneesCalque | undefined): { ton: Ton; code: string } | null => {
  if (calque === 'aucun') return null
  if (v === undefined) return { ton: 'libre', code: '' }
  if (calque === 'time') {
    if (v.time === null) return { ton: 'libre', code: '' }
    return { ton: v.time === 'invest' ? 'ok' : v.time === 'eliminate' ? 'ecart' : 'attente', code: v.time }
  }
  if (calque === 'criticite') {
    if (v.criticite === null) return { ton: 'libre', code: '' }
    return { ton: v.criticite === 'haute' ? 'ecart' : v.criticite === 'moyenne' ? 'attente' : 'ok', code: v.criticite }
  }
  if (v.fin === null) return { ton: 'libre', code: '' }
  return { ton: v.fin === 'hors_support' ? 'ecart' : v.fin === 'moins_de_2_ans' ? 'attente' : 'ok', code: v.fin }
}
