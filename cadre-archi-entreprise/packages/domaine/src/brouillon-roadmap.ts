import { z } from 'zod'
import { indexDe, trimestreDe, type Placement } from './consolidation.ts'
import { IniId } from './id.ts'
import { Personne } from './objets/commun.ts'
import { CmpId, SelectionPortefeuille } from './compositions.ts'
import { CodeParametre } from './portefeuilles.ts'
import { Priorite } from './priorisation.ts'
import { MATURITES_CHIFFRAGE } from './validation.ts'

/** Trimestre `AAAA-Tn`. */
const TrimestreBrouillon = z.string().regex(/^\d{4}-T[1-4]$/)

/** Nombre maximal de gestes conservés pour annuler/rétablir (les plus anciens sont oubliés). */
export const JOURNAL_BROUILLON_MAX = 200
export const ECARTS_BROUILLON_MAX = 2000
export const POSTITS_BROUILLON_MAX = 500

/**
 * Écart d'une initiative par rapport à la roadmap en vigueur : le brouillon ne copie pas la roadmap, il n'en garde que les écarts.
 * `debut`/`fin` : nouvelle période (nul : inchangé) ; `annulee` : l'initiative est grisée (sera abandonnée à la validation).
 */
export const EcartBrouillon = z.strictObject({
  initiative: IniId,
  debut: TrimestreBrouillon.nullable(),
  fin: TrimestreBrouillon.nullable(),
  annulee: z.boolean(),
})
export type EcartBrouillon = z.infer<typeof EcartBrouillon>

/** Post-it : posé sur la roadmap (`initiative` nul, avec une position) ou sur une initiative. Suit le brouillon puis la version validée. */
export const PostitBrouillon = z.strictObject({
  id: z.string().regex(/^PI-\d{3,}$/),
  initiative: IniId.nullable(),
  texte: z.string().trim().min(1).max(2000),
  x: z.number().int().min(0).max(100000).nullable(),
  y: z.number().int().min(0).max(100000).nullable(),
  auteur: Personne,
  date: z.string().min(10).max(40),
})
export type PostitBrouillon = z.infer<typeof PostitBrouillon>

const Horodatage = z.string().min(10).max(40)

/**
 * Un geste du journal, avec l'état avant et après (`null` : absent), pour l'annuler ou le rétablir. `groupe` réunit les gestes d'un
 * même acte (« revenir à la roadmap en vigueur ») : ils s'annulent d'un coup.
 */
export const GesteBrouillon = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ecart'), groupe: z.number().int().nullable(), initiative: IniId, avant: EcartBrouillon.nullable(), apres: EcartBrouillon.nullable(), date: Horodatage, auteur: Personne }),
  z.strictObject({ type: z.literal('postit'), groupe: z.number().int().nullable(), id: z.string(), avant: PostitBrouillon.nullable(), apres: PostitBrouillon.nullable(), date: Horodatage, auteur: Personne }),
])
export type GesteBrouillon = z.infer<typeof GesteBrouillon>

/** Vues de la roadmap que le brouillon reprend de l'écran d'origine. */
export const VUES_ROADMAP_BROUILLON = ['simplifiee', 'dependances', 'capacitaire'] as const
export const MODES_ROADMAP_BROUILLON = ['planning', 'capacite'] as const

/**
 * Paramètres de la vue de la roadmap (UX-E03-F07) : tout ce qui fait « la version affichée ». `composition` (enregistrée) et `selection`
 * (un choix par portefeuille) s'excluent ; `annee` et `exercice` nuls : valeurs par défaut de la roadmap.
 */
export const ParametresVueRoadmap = z.strictObject({
  annee: z.number().int().min(2000).max(2100).nullable(),
  exercice: z.number().int().min(2000).max(2200).nullable(),
  composition: CmpId.nullable(),
  selection: z.array(SelectionPortefeuille).max(100),
  origine: CodeParametre.nullable(),
  maturite: z.enum(MATURITES_CHIFFRAGE).nullable(),
  priorite: Priorite.nullable(),
  vue: z.enum(VUES_ROADMAP_BROUILLON),
  mode: z.enum(MODES_ROADMAP_BROUILLON),
})
export type ParametresVueRoadmap = z.infer<typeof ParametresVueRoadmap>

/** Paramètres par défaut : la roadmap courante, sans filtre, vue simplifiée en mode planning. */
export const PARAMETRES_VUE_ROADMAP_PAR_DEFAUT: ParametresVueRoadmap = {
  annee: null, exercice: null, composition: null, selection: [], origine: null, maturite: null, priorite: null, vue: 'simplifiee', mode: 'planning',
}

/**
 * Brouillon de roadmap : **un seul à la fois, pour tout le monde**, enregistré automatiquement. `version` croît à chaque écriture (écritures concurrentes
 * détectées). `curseur` : nombre de gestes appliqués (le reste du journal peut être rétabli).
 */
export const BrouillonRoadmap = z.strictObject({
  nom: z.string().trim().min(1).max(200),
  creePar: Personne,
  creeLe: Horodatage,
  modifieLe: Horodatage,
  version: z.number().int().min(1),
  /** Empreinte des placements en vigueur à la création : sert à avertir, à la validation, que la roadmap a changé depuis. */
  empreinteVigueur: z.string().max(64),
  /** Base figée à l'ouverture : la version de la roadmap affichée quand on a cliqué sur « Brouillon ». Absente des brouillons antérieurs (défauts). */
  base: ParametresVueRoadmap.optional(),
  /** Paramètres courants du brouillon (composition ou scénarios sur lesquels portent les gestes) ; absents : ceux de la base. */
  parametres: ParametresVueRoadmap.optional(),
  ecarts: z.array(EcartBrouillon).max(ECARTS_BROUILLON_MAX),
  journal: z.array(GesteBrouillon).max(JOURNAL_BROUILLON_MAX),
  curseur: z.number().int().min(0).max(JOURNAL_BROUILLON_MAX),
  postits: z.array(PostitBrouillon).max(POSTITS_BROUILLON_MAX),
})
export type BrouillonRoadmap = z.infer<typeof BrouillonRoadmap>

/** Base du brouillon, avec les défauts pour un brouillon créé avant UX-E03-F07. */
export const baseDe = (b: Pick<BrouillonRoadmap, 'base'>): ParametresVueRoadmap => b.base ?? PARAMETRES_VUE_ROADMAP_PAR_DEFAUT

/** Paramètres courants du brouillon : les siens, sinon ceux de la base. */
export const parametresDe = (b: Pick<BrouillonRoadmap, 'base' | 'parametres'>): ParametresVueRoadmap => b.parametres ?? baseDe(b)

/** Les deux jeux de paramètres composent-ils la même roadmap (même composition enregistrée, ou mêmes choix par portefeuille) ? */
export const memeCompositionParametres = (a: ParametresVueRoadmap, b: ParametresVueRoadmap): boolean => {
  const cle = (p: ParametresVueRoadmap): string => JSON.stringify([p.composition, p.selection.map((s) => `${s.portefeuille}:${s.choix}`).toSorted()])
  return cle(a) === cle(b)
}

// --- Gestes ---

const memeEcart = (a: EcartBrouillon | null, b: EcartBrouillon | null): boolean =>
  a === null || b === null ? a === b : a.debut === b.debut && a.fin === b.fin && a.annulee === b.annulee

/** Un écart sans effet (aucune date, pas annulée) n'est pas conservé. */
export const ecartNul = (e: EcartBrouillon): boolean => e.debut === null && e.fin === null && !e.annulee

export const ecartDe = (b: Pick<BrouillonRoadmap, 'ecarts'>, initiative: string): EcartBrouillon | null => b.ecarts.find((e) => e.initiative === initiative) ?? null

const poserEcart = (ecarts: readonly EcartBrouillon[], initiative: string, e: EcartBrouillon | null): EcartBrouillon[] => {
  const autres = ecarts.filter((x) => x.initiative !== initiative)
  return e === null ? autres : [...autres, e].toSorted((x, y) => Number(x.initiative > y.initiative) - Number(x.initiative < y.initiative))
}

const poserPostit = (postits: readonly PostitBrouillon[], id: string, p: PostitBrouillon | null): PostitBrouillon[] => {
  const autres = postits.filter((x) => x.id !== id)
  return p === null ? autres : [...autres, p].toSorted((x, y) => Number(x.id > y.id) - Number(x.id < y.id))
}

const effet = (b: BrouillonRoadmap, g: GesteBrouillon, sens: 'avant' | 'apres'): BrouillonRoadmap =>
  g.type === 'ecart'
    ? { ...b, ecarts: poserEcart(b.ecarts, g.initiative, g[sens]) }
    : { ...b, postits: poserPostit(b.postits, g.id, g[sens]) }

/** Prochain groupe de gestes (pour les actes qui touchent plusieurs initiatives). */
export const prochainGroupe = (b: Pick<BrouillonRoadmap, 'journal'>): number => b.journal.reduce((m, g) => Math.max(m, g.groupe ?? 0), 0) + 1

/**
 * Applique des gestes : ils entrent dans le journal, après le curseur (les gestes rétablissables sont oubliés). Un geste sans effet
 * est ignoré. Le journal est plafonné : le plus ancien est oublié (il ne peut plus être annulé).
 */
export const appliquerGestes = (b: BrouillonRoadmap, gestes: readonly GesteBrouillon[]): BrouillonRoadmap => {
  const utiles = gestes.filter((g) => (g.type === 'ecart' ? !memeEcart(g.avant, g.apres) : JSON.stringify(g.avant) !== JSON.stringify(g.apres)))
  if (utiles.length === 0) return b
  let r: BrouillonRoadmap = { ...b, journal: b.journal.slice(0, b.curseur) }
  for (const g of utiles) r = { ...effet(r, g, 'apres'), journal: [...r.journal, g] }
  const trop = Math.max(0, r.journal.length - JOURNAL_BROUILLON_MAX)
  const journal = r.journal.slice(trop)
  return { ...r, journal, curseur: journal.length, modifieLe: utiles[utiles.length - 1]?.date ?? b.modifieLe }
}

/** Gestes du dernier acte (le même groupe, ou le seul geste), en partant du curseur. */
const acteAvant = (b: BrouillonRoadmap): readonly GesteBrouillon[] => {
  const dernier = b.journal[b.curseur - 1]
  if (dernier === undefined) return []
  if (dernier.groupe === null) return [dernier]
  return b.journal.slice(0, b.curseur).filter((g) => g.groupe === dernier.groupe)
}

const acteApres = (b: BrouillonRoadmap): readonly GesteBrouillon[] => {
  const suivant = b.journal[b.curseur]
  if (suivant === undefined) return []
  if (suivant.groupe === null) return [suivant]
  return b.journal.slice(b.curseur).filter((g) => g.groupe === suivant.groupe)
}

/** Annule le dernier acte ; `null` s'il n'y a rien à annuler. */
export const annulerDernierGeste = (b: BrouillonRoadmap, date: string): BrouillonRoadmap | null => {
  const acte = acteAvant(b)
  if (acte.length === 0) return null
  let r = b
  for (const g of acte.toReversed()) r = effet(r, g, 'avant')
  return { ...r, curseur: b.curseur - acte.length, modifieLe: date }
}

/** Rétablit le dernier acte annulé ; `null` s'il n'y a rien à rétablir. */
export const retablirGeste = (b: BrouillonRoadmap, date: string): BrouillonRoadmap | null => {
  const acte = acteApres(b)
  if (acte.length === 0) return null
  let r = b
  for (const g of acte) r = effet(r, g, 'apres')
  return { ...r, curseur: b.curseur + acte.length, modifieLe: date }
}

// --- Effet sur les placements ---

/** Période occupée par un ensemble de placements : premier trimestre et dernier trimestre (inclus). */
const empan = (ps: readonly Placement[]): { debut: number; fin: number } | null => {
  if (ps.length === 0) return null
  return { debut: Math.min(...ps.map((p) => indexDe(p.debut))), fin: Math.max(...ps.map((p) => indexDe(p.debut) + p.duree - 1)) }
}

const initiativeDeCle = (cle: string): string => cle.replace(/-L\d+$/, '')

/**
 * Placements affichés par le brouillon (clé : ID de lot, ou d'initiative sans lot). Une initiative **annulée** n'est plus placée. Sinon
 * ses placements sont **décalés** de l'écart de début, et ceux qui finissaient avec l'initiative sont allongés (ou raccourcis) de l'écart
 * de fin. Une initiative sans placement en vigueur ne reçoit pas d'écart de dates (rien à décaler).
 */
export const appliquerEcartsAuxPlacements = (placements: Readonly<Record<string, Placement>>, ecarts: readonly EcartBrouillon[]): Record<string, Placement> => {
  const resultat: Record<string, Placement> = { ...placements }
  const retirees = new Set<string>()
  for (const e of ecarts) {
    const cles = Object.keys(placements).filter((c) => initiativeDeCle(c) === e.initiative)
    if (e.annulee) {
      for (const c of cles) retirees.add(c)
      continue
    }
    const base = empan(cles.map((c) => placements[c] as Placement))
    if (base === null) continue
    const decalage = e.debut === null ? 0 : indexDe(e.debut) - base.debut
    const finVoulue = e.fin === null ? base.fin + decalage : indexDe(e.fin)
    const rallonge = finVoulue - (base.fin + decalage)
    for (const c of cles) {
      const p = placements[c] as Placement
      const debut = indexDe(p.debut) + decalage
      const termine = indexDe(p.debut) + p.duree - 1 === base.fin
      const duree = Math.max(1, Math.min(40, p.duree + (termine ? rallonge : 0)))
      resultat[c] = { debut: trimestreDe(debut), duree }
    }
  }
  return Object.fromEntries(Object.entries(resultat).filter(([c]) => !retirees.has(c)))
}

/** Empreinte (hachage simple, non cryptographique) des placements : change dès qu'un lot bouge. */
export const empreintePlacements = (placements: Readonly<Record<string, Placement>>): string => {
  const texte = Object.keys(placements).toSorted().map((c) => `${c}:${(placements[c] as Placement).debut}:${String((placements[c] as Placement).duree)}`).join('|')
  let h = 5381
  for (let i = 0; i < texte.length; i++) h = ((h * 33) ^ texte.charCodeAt(i)) >>> 0
  return h.toString(16)
}
