import type { DispositionApi, EcartApi, ElementApi, FluxNommeApi, Niveau, RelationApi, SourceApi } from '~/utils/schemas'

/**
 * Éditeur de schémas C1 / C2 : état local des boîtes et des flux (tels que le serveur les sert : positions, technologies, mode),
 * contrôles de cohérence immédiats (mêmes codes que le domaine, `erreursSchema`), mise en page classique. Le serveur reste l'autorité :
 * il revérifie à l'enregistrement, calcule l'écart actuel / cible et propose les mises en page de l'assistant.
 */
/** Une boîte de l'éditeur a toujours une position (celle du serveur, sinon celle de la disposition servie). */
export type ElementEdite = Omit<ElementApi, 'x' | 'y'> & { x: number; y: number }
export type RelationEditee = RelationApi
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

export const copie = (e: EtatSchema): EtatSchema => ({ elements: e.elements.map((x) => ({ ...x })), relations: e.relations.map((x) => ({ ...x })) })

/** `true` : aucune boîte de la source n'a de position enregistrée (schéma généré ou ancien), la disposition servie est automatique. */
export const sansPositions = (source: SourceApi): boolean => source.elements.every((e) => e.x === null || e.y === null)

/** État d'édition d'une source servie : positions enregistrées, sinon celles de la disposition servie (jamais recalculées ici). */
export const depuisSource = (source: SourceApi, disposition: DispositionApi): EtatSchema => {
  const place = new Map(disposition.noeuds.map((n) => [n.cle, n]))
  return {
    elements: source.elements.map((e) => ({ ...e, x: e.x ?? place.get(e.cle)?.x ?? 40, y: e.y ?? place.get(e.cle)?.y ?? 40 })),
    relations: source.relations.map((r) => ({ ...r })),
  }
}

/** Contenu envoyé à l'enregistrement et à la mise en page de l'assistant : tout ce que la boîte et le flux portent. */
export const contenuDe = (e: EtatSchema): { elements: ElementApi[]; relations: RelationApi[] } => ({
  elements: e.elements.map((el) => ({ ...el })),
  relations: e.relations.map((r) => ({ ...r })),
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
  // Schéma libre : un flux vers soi et deux flux identiques sont permis.
  for (const r of e.relations) {
    if (!cles.has(r.de) || !cles.has(r.vers)) erreurs.push('relation_inconnue')
    if (r.libelle.trim() === '') erreurs.push('libelle_vide')
  }
  return [...new Set(erreurs)]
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
export const bord = (r: Rect, cx: number, cy: number): [number, number] => {
  const mx = r.x + LARGEUR / 2
  const my = r.y + HAUTEUR / 2
  const dx = cx - mx
  const dy = cy - my
  if (dx === 0 && dy === 0) return [mx, my]
  const t = Math.min(dx === 0 ? Infinity : LARGEUR / 2 / Math.abs(dx), dy === 0 ? Infinity : HAUTEUR / 2 / Math.abs(dy))
  return [mx + dx * t, my + dy * t]
}

export type TraitFlux = { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; via: { x: number; y: number } | null }
/**
 * Segment d'un flux entre les bords de ses deux boîtes ; le libellé se pose au milieu. Un flux vers soi (schéma libre) est une boucle :
 * départ sur le bord haut, point de passage au-dessus du coin haut droit, arrivée sur le bord droit.
 */
export const traitDe = (de: Rect, vers: Rect): TraitFlux => {
  if (de.x === vers.x && de.y === vers.y) {
    const via = { x: de.x + LARGEUR + 34, y: de.y - 34 }
    return { x1: de.x + LARGEUR - 50, y1: de.y, x2: de.x + LARGEUR, y2: de.y + 30, lx: de.x + LARGEUR - 10, ly: de.y - 52, via }
  }
  const [x1, y1] = bord(de, vers.x + LARGEUR / 2, vers.y + HAUTEUR / 2)
  const [x2, y2] = bord(vers, de.x + LARGEUR / 2, de.y + HAUTEUR / 2)
  return { x1, y1, x2, y2, lx: (x1 + x2) / 2, ly: (y1 + y2) / 2, via: null }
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

/**
 * APERÇU de l'écart avant enregistrement. L'écart d'une version enregistrée est celui que le serveur sert (`ecart`) ; ce calcul local
 * ne sert qu'à montrer, tant que des modifications ne sont pas enregistrées, l'écart de ce que l'architecte est en train d'éditer.
 * Mêmes règles que le serveur : boîte reconnue par sa clé, flux par (départ, arrivée, libellé normalisé) en multiensemble, un flux ajouté
 * et un flux retiré de mêmes extrémités forment un flux modifié, comme un flux gardé dont la technologie ou le mode change ; les positions
 * ne comptent jamais (`ecartSchemas` du domaine, à garder alignés).
 */
export const ecartApercu = (actuel: EtatSchema, cible: EtatSchema): EcartApi => {
  const parCle = (e: EtatSchema): Map<string, ElementEdite> => new Map(e.elements.map((x) => [x.cle, x]))
  const a = parCle(actuel)
  const c = parCle(cible)
  const nomDe = (e: EtatSchema, cle: string): string => e.elements.find((x) => x.cle === cle)?.nom ?? cle
  const nomme = (e: EtatSchema, r: RelationEditee): FluxNommeApi => ({ ...r, deNom: nomDe(e, r.de), versNom: nomDe(e, r.vers) })
  const normal = (l: string): string => l.trim().toLowerCase().replaceAll(/\s+/g, ' ')
  const cleFlux = (r: RelationEditee): string => `${r.de}>${r.vers}>${normal(r.libelle)}`
  const parCleFlux = (liste: readonly RelationEditee[]): Map<string, RelationEditee[]> => {
    const m = new Map<string, RelationEditee[]>()
    for (const r of liste) m.set(cleFlux(r), [...(m.get(cleFlux(r)) ?? []), r])
    return m
  }
  const fluxActuel = parCleFlux(actuel.relations)
  const fluxCible = parCleFlux(cible.relations)
  const modifies: EcartApi['fluxModifies'] = []
  const nouveaux: RelationEditee[] = []
  // Flux de même clé appariés dans l'ordre ; un flux gardé dont la technologie ou le mode change est modifié.
  for (const [k, apres] of fluxCible) {
    const avant = fluxActuel.get(k) ?? []
    apres.forEach((r, i) => {
      const x = avant[i]
      if (x === undefined) nouveaux.push(r)
      else if (x.technologie !== r.technologie || x.mode !== r.mode) modifies.push({ avant: nomme(actuel, x), apres: nomme(cible, r) })
    })
  }
  const anciens = [...fluxActuel].flatMap(([k, avant]) => avant.slice((fluxCible.get(k) ?? []).length))
  const ajoutes: FluxNommeApi[] = []
  const pris = new Set<RelationEditee>()
  for (const apres of nouveaux) {
    const avant = anciens.find((r) => r.de === apres.de && r.vers === apres.vers && !pris.has(r))
    if (avant === undefined) ajoutes.push(nomme(cible, apres))
    else { pris.add(avant); modifies.push({ avant: nomme(actuel, avant), apres: nomme(cible, apres) }) }
  }
  const champs = (x: ElementEdite, y: ElementEdite): ('nom' | 'type' | 'application' | 'technologies')[] =>
    (['nom', 'type', 'application', 'technologies'] as const).filter((k) => x[k] !== y[k])
  return {
    boitesAjoutees: cible.elements.filter((x) => !a.has(x.cle)).map((x) => ({ cle: x.cle, nom: x.nom })),
    boitesRetirees: actuel.elements.filter((x) => !c.has(x.cle)).map((x) => ({ cle: x.cle, nom: x.nom })),
    boitesModifiees: cible.elements.flatMap((y) => {
      const x = a.get(y.cle)
      const diff = x === undefined ? [] : champs(x, y)
      return diff.length === 0 ? [] : [{ cle: y.cle, nom: y.nom, champs: diff }]
    }),
    fluxAjoutes: ajoutes,
    fluxRetires: anciens.filter((r) => !pris.has(r)).map((r) => nomme(actuel, r)),
    fluxModifies: modifies,
  }
}
export const ecartVide = (e: EcartApi): boolean =>
  e.boitesAjoutees.length + e.boitesRetirees.length + e.boitesModifiees.length + e.fluxAjoutes.length + e.fluxRetires.length + e.fluxModifies.length === 0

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
