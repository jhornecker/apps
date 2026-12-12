import { z } from 'zod'
import { DecisionId, type IniId } from './id.ts'
import { indexDe, periodeDe, type Placement } from './consolidation.ts'
import type { LotInitiative } from './lots.ts'
import { DateIso } from './temps.ts'
import { comparerIds } from './ordre-ids.ts'

/**
 * Adhérences détectées (spec-roadmap › Adhérences détectées ; RG-ADH-01 à RG-ADH-03 ; ADR projet « adhérences ») : fonctions **pures et
 * déterministes**, sans lecture ni écriture. Une adhérence non qualifiée n'est jamais stockée : elle est recalculée à chaque appel.
 */

export const SIGNAUX_ADHERENCE = ['meme_application', 'decommission_croisee', 'meme_gap', 'meme_regle_en_ecart', 'meme_capacite', 'meme_equipe'] as const
export const SignalAdherence = z.enum(SIGNAUX_ADHERENCE)
export type SignalAdherence = z.infer<typeof SignalAdherence>

export const QUALIFICATIONS_ADHERENCE = ['dependance', 'conflit', 'doublon', 'voisinage'] as const
export const QualificationAdherence = z.enum(QUALIFICATIONS_ADHERENCE)
export type QualificationAdherence = z.infer<typeof QualificationAdherence>

/**
 * Attributs du lien `adherence` (ADR projet « adhérences »), rangé dans le fichier de l'initiative de plus petit ID. `signaux` et `score` sont
 * ceux que le **code** a calculés au moment de la qualification ; `decision` : l'arbitrage créé par un conflit.
 */
export const attributsAdherence = {
  qualification: QualificationAdherence,
  signaux: z.array(SignalAdherence).max(SIGNAUX_ADHERENCE.length).default([]),
  score: z.number().int().min(0).max(1000),
  qualifiePar: z.string().trim().min(1).max(120),
  date: DateIso,
  decision: DecisionId.nullable().default(null),
}

/** Poids de la spec ; `meme_application` vaut 4 avec recouvrement des périodes, `poidsSansRecouvrement` sinon. */
export const POIDS_PAR_DEFAUT: Readonly<Record<SignalAdherence, number>> = {
  meme_application: 4,
  decommission_croisee: 5,
  meme_gap: 2,
  meme_regle_en_ecart: 2,
  meme_capacite: 1,
  meme_equipe: 3,
}
export const SEUIL_PAR_DEFAUT = 4
export const POIDS_SANS_RECOUVREMENT_PAR_DEFAUT = 2

/** Section `adherences` de `parametrage/portefeuilles.yaml` : tout champ absent prend la valeur de la spec. */
export const ParametrageAdherences = z
  .object({
    seuil: z.number().int().min(1).max(100).default(SEUIL_PAR_DEFAUT),
    poids: z.array(z.strictObject({ signal: SignalAdherence, poids: z.number().int().min(0).max(50) })).max(SIGNAUX_ADHERENCE.length).default([]),
    poidsSansRecouvrement: z.number().int().min(0).max(50).default(POIDS_SANS_RECOUVREMENT_PAR_DEFAUT),
  })
  .superRefine((p, ctx) => {
    const signaux = p.poids.map((x) => x.signal)
    if (new Set(signaux).size !== signaux.length) ctx.addIssue({ code: 'custom', path: ['poids'], message: 'signal_en_double' })
  })
export type ParametrageAdherences = z.infer<typeof ParametrageAdherences>

export const PARAMETRAGE_ADHERENCES_PAR_DEFAUT: ParametrageAdherences = ParametrageAdherences.parse({})

/** Poids d'un signal : celui du paramétrage, à défaut celui de la spec. */
export const poidsDe = (parametrage: ParametrageAdherences, signal: SignalAdherence): number =>
  parametrage.poids.find((p) => p.signal === signal)?.poids ?? POIDS_PAR_DEFAUT[signal]

/** Signaux que les extensions actives permettent de produire : le cœur seul n'en produit que deux. `meme_equipe` attend L5-E01. */
export const signauxActifs = (extensions: readonly string[]): readonly SignalAdherence[] => [
  'meme_application',
  'decommission_croisee',
  ...(extensions.includes('architecture') ? (['meme_gap', 'meme_regle_en_ecart', 'meme_capacite'] as const) : []),
]

// --- Entrées ---

/** Lien vu par la détection : seuls ces champs comptent (un `Lien` en est un sous-type ; évite un cycle avec `liens.ts`). */
export type LienAdherable = { readonly type: string; readonly cible: string; readonly nature?: string; readonly evaluation?: string }

export type UniteAdherence = Pick<LotInitiative, 'id' | 'statut'> & { readonly liens: readonly LienAdherable[] }

/** Initiative vue par la détection : seuls ces champs comptent (une `Initiative` en est un sous-type). */
export type InitiativeAdherence = {
  readonly id: IniId
  readonly statut: string
  readonly lots: readonly UniteAdherence[]
  readonly liens: readonly LienAdherable[]
}

/** Lien `adherence` déjà posé, tel que la détection le relit. */
export type QualificationPosee = { readonly a: IniId; readonly b: IniId; readonly qualification: QualificationAdherence; readonly signaux: readonly SignalAdherence[] }

export type ContexteAdherences = {
  /** Placements de la composition affichée, par ID de lot (ID d'initiative pour le lot implicite). */
  readonly placements: Readonly<Record<string, Placement>>
  readonly parametrage: ParametrageAdherences
  readonly extensions: readonly string[]
  /** Capacités visées par un gap (`gap porte_sur capacite`) et servies par une application (`application sert capacite`). */
  readonly capacitesDeGap: ReadonlyMap<string, readonly string[]>
  readonly capacitesDApplication: ReadonlyMap<string, readonly string[]>
  /** Paires déjà reliées par `depend_de` (clé `a|b`, `a` < `b`) : voir `pairesRelieesParDependance`. */
  readonly reliees: ReadonlySet<string>
  readonly qualifiees: readonly QualificationPosee[]
  /** Limite le calcul aux paires de cette initiative (recalcul après modification). */
  readonly parmi?: IniId | undefined
}

// --- Sorties ---

export type SignalDetecte = { readonly code: SignalAdherence; readonly poids: number; readonly elements: readonly string[] }

export type ParLots = { readonly a: string; readonly b: string; readonly score: number; readonly signaux: readonly SignalDetecte[] }

export const ETATS_ADHERENCE = ['proposee', 'a_requalifier', 'qualifiee'] as const
export type EtatAdherence = (typeof ETATS_ADHERENCE)[number]

export type AdherenceDetectee = {
  /** Initiative de plus petit ID. */
  readonly a: IniId
  readonly b: IniId
  /** Meilleure paire de lots : unités (lot, ou lot implicite = ID d'initiative) dont le score remonte à l'initiative. */
  readonly lotA: string | null
  readonly lotB: string | null
  readonly signaux: readonly SignalDetecte[]
  readonly score: number
  readonly etat: EtatAdherence
  readonly qualification: QualificationAdherence | null
  /** Signaux absents de la qualification posée : non vide pour `a_requalifier`. */
  readonly nouveauxSignaux: readonly SignalAdherence[]
  /** Toutes les paires de lots qui atteignent le seuil (mode « lots » de la matrice). */
  readonly parLots: readonly ParLots[]
}

// --- Détection ---

const FINAUX: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

const comparer = (x: string, y: string): number => {
  if (x < y) return -1
  if (x > y) return 1
  return 0
}

export { comparerIds } from './ordre-ids.ts'

/** Le plus petit des deux ID d'initiative : celui dont le fichier porte le lien `adherence`. */
export const plusPetitId = (x: string, y: string): string => (comparerIds(x, y) <= 0 ? x : y)

export const clePaire = (x: string, y: string): string => (comparerIds(x, y) <= 0 ? `${x}|${y}` : `${y}|${x}`)

/** Paires d'initiatives reliées par une dépendance déclarée (cible résolue en initiative, sens indifférent). */
export const pairesRelieesParDependance = (dependances: readonly { readonly sourceInitiative: string; readonly cibleInitiative: string | null }[]): ReadonlySet<string> =>
  new Set(dependances.flatMap((d) => (d.cibleInitiative === null || d.cibleInitiative === d.sourceInitiative ? [] : [clePaire(d.sourceInitiative, d.cibleInitiative)])))

type Unite = { readonly id: string; readonly applications: ReadonlyMap<string, 'cree' | 'modifie' | 'decommissionne'> }

const FORCE = { cree: 1, modifie: 2, decommissionne: 3 } as const
type Nature = keyof typeof FORCE

const touches = (liens: readonly { readonly type: string; readonly cible: string; readonly nature?: string }[]): [string, Nature][] =>
  liens.flatMap((l): [string, Nature][] => (l.type === 'touche' && (l.nature === 'cree' || l.nature === 'modifie' || l.nature === 'decommissionne') ? [[l.cible, l.nature]] : []))

const fusionner = (cartes: readonly [string, Nature][][]): Map<string, Nature> => {
  const r = new Map<string, Nature>()
  for (const [app, nature] of cartes.flat()) {
    const deja = r.get(app)
    // Un touche d'initiative et un touche de lot sur la même application : la nature la plus forte l'emporte.
    if (deja === undefined || FORCE[nature] > FORCE[deja]) r.set(app, nature)
  }
  return r
}

/** Unités de calcul : lots non abandonnés (applications du lot et de l'initiative), ou lot implicite d'une initiative sans lot. */
const unitesDe = (i: InitiativeAdherence): readonly Unite[] => {
  const siennes = touches(i.liens)
  if (i.lots.length === 0) return [{ id: i.id, applications: fusionner([siennes]) }]
  return i.lots
    .filter((l) => l.statut !== 'abandonne')
    .toSorted((x, y) => comparerIds(x.id, y.id))
    .map((l) => ({ id: l.id, applications: fusionner([siennes, touches(l.liens)]) }))
}

const recouvrent = (a: string, b: string, placements: ContexteAdherences['placements']): boolean => {
  const pa = placements[a]
  const pb = placements[b]
  if (pa === undefined || pb === undefined) return false
  const [x, y] = [periodeDe(pa), periodeDe(pb)]
  return indexDe(x.debut) <= indexDe(y.fin) && indexDe(y.debut) <= indexDe(x.fin)
}

const trier = (xs: Iterable<string>): string[] => [...new Set(xs)].sort(comparer)

/** Signaux du cœur entre deux unités. */
const signauxUnites = (u: Unite, v: Unite, contexte: ContexteAdherences): readonly SignalDetecte[] => {
  const signaux: SignalDetecte[] = []
  const communes = trier([...u.applications.keys()].filter((app) => v.applications.has(app)))
  if (communes.length > 0) {
    const poids = recouvrent(u.id, v.id, contexte.placements) ? poidsDe(contexte.parametrage, 'meme_application') : contexte.parametrage.poidsSansRecouvrement
    signaux.push({ code: 'meme_application', poids, elements: communes })
  }
  const croisees = trier([
    ...[...u.applications].filter(([app, n]) => n === 'decommissionne' && ['cree', 'modifie'].includes(v.applications.get(app) ?? '')).map(([app]) => app),
    ...[...v.applications].filter(([app, n]) => n === 'decommissionne' && ['cree', 'modifie'].includes(u.applications.get(app) ?? '')).map(([app]) => app),
  ])
  if (croisees.length > 0) signaux.push({ code: 'decommission_croisee', poids: poidsDe(contexte.parametrage, 'decommission_croisee'), elements: croisees })
  return signaux
}

const somme = (signaux: readonly SignalDetecte[]): number => signaux.reduce((n, s) => n + s.poids, 0)

/** Éléments d'initiative (extension Architecture) : gaps visés, règles en écart, capacités atteintes. */
const elementsInitiative = (i: InitiativeAdherence, contexte: ContexteAdherences): Readonly<Record<'meme_gap' | 'meme_regle_en_ecart' | 'meme_capacite', ReadonlySet<string>>> => {
  const gaps = new Set(i.liens.flatMap((l) => (l.type === 'vise' ? [l.cible] : [])))
  const regles = new Set(i.liens.flatMap((l) => (l.type === 'evaluee_sur' && l.evaluation === 'ecart' ? [l.cible] : [])))
  const capacites = new Set<string>()
  for (const g of gaps) for (const c of contexte.capacitesDeGap.get(g) ?? []) capacites.add(c)
  const apps = new Set([...touches(i.liens).map(([a]) => a), ...i.lots.flatMap((l) => touches(l.liens).map(([a]) => a))])
  for (const a of apps) for (const c of contexte.capacitesDApplication.get(a) ?? []) capacites.add(c)
  return { meme_gap: gaps, meme_regle_en_ecart: regles, meme_capacite: capacites }
}

const inter = (x: ReadonlySet<string>, y: ReadonlySet<string>): string[] => trier([...x].filter((e) => y.has(e)))

type EvaluationPaire = { readonly meilleure: ParLots | null; readonly parLots: readonly ParLots[]; readonly signaux: readonly SignalDetecte[] }

type ElementsInitiative = ReturnType<typeof elementsInitiative>

/** La meilleure paire de lots (score le plus haut) et toutes celles qui atteignent le seuil. */
const lotsDeLaPaire = (unitesA: readonly Unite[], unitesB: readonly Unite[], contexte: ContexteAdherences): { readonly meilleure: ParLots | null; readonly parLots: readonly ParLots[] } => {
  const parLots: ParLots[] = []
  let meilleure: ParLots | null = null
  for (const u of unitesA) {
    for (const v of unitesB) {
      const signaux = signauxUnites(u, v, contexte)
      if (signaux.length === 0) continue
      const paire: ParLots = { a: u.id, b: v.id, score: somme(signaux), signaux }
      if (meilleure === null || paire.score > meilleure.score) meilleure = paire
      if (paire.score >= contexte.parametrage.seuil) parLots.push(paire)
    }
  }
  return { meilleure, parLots }
}

/** Signaux d'initiative de l'extension Architecture : mêmes gaps, mêmes règles en écart, mêmes capacités. */
const signauxArchitecture = (ea: ElementsInitiative, eb: ElementsInitiative, contexte: ContexteAdherences): SignalDetecte[] => {
  const signaux: SignalDetecte[] = []
  for (const code of ['meme_gap', 'meme_regle_en_ecart', 'meme_capacite'] as const) {
    const communs = inter(ea[code], eb[code])
    if (communs.length > 0) signaux.push({ code, poids: poidsDe(contexte.parametrage, code), elements: communs })
  }
  return signaux
}

/** Signaux d'une paire : meilleure paire de lots (et toutes celles qui atteignent le seuil), puis signaux d'initiative (extension Architecture). */
const evaluerPaire = (
  unitesA: readonly Unite[], unitesB: readonly Unite[],
  ea: ElementsInitiative | null, eb: ElementsInitiative | null, contexte: ContexteAdherences,
): EvaluationPaire => {
  const { meilleure, parLots } = lotsDeLaPaire(unitesA, unitesB, contexte)
  const signaux: SignalDetecte[] = [...(meilleure?.signaux ?? []), ...(ea !== null && eb !== null ? signauxArchitecture(ea, eb, contexte) : [])]
  return { meilleure, parLots, signaux }
}

/**
 * Signaux et score d'une paire **quel que soit son état** (sous le seuil, déjà reliée ou qualifiée) : la qualification enregistre ce que
 * le code calcule, jamais ce que l'appelant ou l'assistant dit. Les deux initiatives doivent figurer dans `initiatives`.
 */
export const evaluerPaireInitiatives = (
  initiatives: readonly InitiativeAdherence[], idA: IniId, idB: IniId, contexte: ContexteAdherences,
): { readonly lotA: string | null; readonly lotB: string | null; readonly signaux: readonly SignalDetecte[]; readonly score: number } | null => {
  const a = initiatives.find((i) => i.id === idA)
  const b = initiatives.find((i) => i.id === idB)
  if (a === undefined || b === undefined) return null
  const architecture = contexte.extensions.includes('architecture')
  const e = evaluerPaire(unitesDe(a), unitesDe(b), architecture ? elementsInitiative(a, contexte) : null, architecture ? elementsInitiative(b, contexte) : null, contexte)
  return { lotA: e.meilleure?.a ?? null, lotB: e.meilleure?.b ?? null, signaux: e.signaux, score: somme(e.signaux) }
}

/** Options d'un doublon (fusionner, abandonner l'une des deux) : calculées, jamais appliquées ; une initiative finale n'en reçoit aucune. */
export type OptionDoublon = { readonly code: 'fusionner' | 'abandonner'; readonly initiative: IniId; readonly vers: IniId | null }

export const optionsDoublon = (a: Pick<InitiativeAdherence, 'id' | 'statut'>, b: Pick<InitiativeAdherence, 'id' | 'statut'>): readonly OptionDoublon[] => {
  const vivantes = [a, b].filter((i) => !FINAUX.has(i.statut)).toSorted((x, y) => comparerIds(x.id, y.id))
  const [premiere, seconde] = vivantes
  return [
    ...(premiere === undefined || seconde === undefined ? [] : [{ code: 'fusionner', initiative: seconde.id, vers: premiere.id } as const]),
    ...vivantes.map((i) => ({ code: 'abandonner', initiative: i.id, vers: null }) as const),
  ]
}

/** Clés `genre:valeur` des éléments d'une initiative (gaps, règles en écart, capacités). */
const clesDesElements = (e: ElementsInitiative | null | undefined): string[] =>
  e === null || e === undefined ? [] : Object.entries(e).flatMap(([genre, valeurs]) => [...valeurs].map((v) => `${genre}:${v}`))

/** Pour chaque clé (application, gap, règle, capacité), les initiatives qui la portent. */
const initiativesParCle = (triees: readonly InitiativeAdherence[], unites: ReadonlyMap<string, readonly Unite[]>, elements: ReadonlyMap<string, ElementsInitiative | null>): Map<string, Set<string>> => {
  const parCle = new Map<string, Set<string>>()
  const poser = (cle: string, id: string): void => {
    const s = parCle.get(cle) ?? new Set<string>()
    s.add(id)
    parCle.set(cle, s)
  }
  for (const i of triees) {
    for (const u of unites.get(i.id) ?? []) for (const app of u.applications.keys()) poser(`app:${app}`, i.id)
    for (const cle of clesDesElements(elements.get(i.id))) poser(cle, i.id)
  }
  return parCle
}

/** Paires candidates : initiatives qui partagent au moins une clé ; aucune comparaison en n². */
const pairesCandidates = (
  triees: readonly InitiativeAdherence[], unites: ReadonlyMap<string, readonly Unite[]>, elements: ReadonlyMap<string, ElementsInitiative | null>, contexte: ContexteAdherences,
): Set<string> => {
  const candidates = new Set<string>()
  for (const ids of initiativesParCle(triees, unites, elements).values()) {
    const liste = [...ids].sort(comparerIds)
    for (let x = 0; x < liste.length; x += 1) for (let y = x + 1; y < liste.length; y += 1) candidates.add(`${liste[x] as string}|${liste[y] as string}`)
  }
  // Une paire qualifiée reste visible même quand plus aucune clé ne la porte.
  for (const q of contexte.qualifiees) candidates.add(clePaire(q.a, q.b))
  return candidates
}

const comparerCles = (x: string, y: string): number => {
  const [xa = '', xb = ''] = x.split('|')
  const [ya = '', yb = ''] = y.split('|')
  return comparerIds(xa, ya) || comparerIds(xb, yb)
}

/** L'adhérence d'une paire : qualifiée (ou à requalifier si un nouveau signal apparaît), proposée à partir du seuil, ou aucune. */
const adherenceDePaire = (
  cle: string, a: InitiativeAdherence, b: InitiativeAdherence, evaluation: EvaluationPaire, contexte: ContexteAdherences,
): AdherenceDetectee | null => {
  const { meilleure, parLots, signaux } = evaluation
  const score = somme(signaux)
  const finale = FINAUX.has(a.statut) || FINAUX.has(b.statut)
  const qualifiee = contexte.qualifiees.find((q) => clePaire(q.a, q.b) === cle) ?? null
  const base = { a: a.id, b: b.id, lotA: meilleure?.a ?? null, lotB: meilleure?.b ?? null, signaux, score, parLots }
  if (qualifiee !== null) {
    const nouveaux = signaux.map((s) => s.code).filter((c) => !qualifiee.signaux.includes(c))
    return { ...base, etat: nouveaux.length > 0 && !finale ? 'a_requalifier' : 'qualifiee', qualification: qualifiee.qualification, nouveauxSignaux: finale ? [] : nouveaux }
  }
  if (!contexte.reliees.has(cle) && !finale && score >= contexte.parametrage.seuil) return { ...base, etat: 'proposee', qualification: null, nouveauxSignaux: [] }
  return null
}

/**
 * RG-ADH-01 à RG-ADH-03 : les paires d'initiatives qui touchent les mêmes éléments, avec leur score.
 * - calcul au niveau des **lots** (lot non abandonné, ou lot implicite) puis remontée : le score d'une paire est celui de sa meilleure
 *   paire de lots (départage par ID croissants), augmenté des signaux d'initiative de l'extension Architecture ;
 * - proposée à partir du seuil ; une paire reliée par `depend_de` n'est pas reproposée ; une paire qualifiée n'est reproposée
 *   (`a_requalifier`) que si un signal absent de sa qualification apparaît ; initiatives clôturées ou abandonnées : jamais proposées ;
 * - déterministe : résultat trié par ID numériques, indépendant de l'ordre d'entrée.
 */
export const detecterAdherences = (initiatives: readonly InitiativeAdherence[], contexte: ContexteAdherences): readonly AdherenceDetectee[] => {
  const triees = initiatives.toSorted((x, y) => comparerIds(x.id, y.id))
  const parId = new Map(triees.map((i) => [i.id as string, i]))
  const unites = new Map(triees.map((i) => [i.id as string, unitesDe(i)]))
  const architecture = contexte.extensions.includes('architecture')
  const elements = new Map(triees.map((i) => [i.id as string, architecture ? elementsInitiative(i, contexte) : null]))
  const resultat: AdherenceDetectee[] = []
  for (const cle of [...pairesCandidates(triees, unites, elements, contexte)].sort(comparerCles)) {
    const [ida = '', idb = ''] = cle.split('|')
    if (contexte.parmi !== undefined && ida !== contexte.parmi && idb !== contexte.parmi) continue
    const a = parId.get(ida)
    const b = parId.get(idb)
    if (a === undefined || b === undefined) continue
    const evaluation = evaluerPaire(unites.get(a.id) ?? [], unites.get(b.id) ?? [], elements.get(a.id) ?? null, elements.get(b.id) ?? null, contexte)
    const adherence = adherenceDePaire(cle, a, b, evaluation, contexte)
    if (adherence !== null) resultat.push(adherence)
  }
  return resultat
}

// --- Matrice des adhérences (L4-E03-F03) ---

/** Au-delà de ce nombre d'initiatives, la matrice exige un filtre de portefeuille (spec : pensée pour 50 à 150 initiatives). */
export const SEUIL_FILTRE_OBLIGATOIRE = 150

/**
 * Ordre des lignes et des colonnes de la matrice : par portefeuille (alphabétique, « à rattacher » en dernier), puis par priorité (P1, P2, P3), puis par ID numérique. Un objet sans priorité compte comme P3 :
 * l'ordre est alors celui des ID.
 */
export const ordreMatrice = <T extends { readonly id: string; readonly portefeuille: string | null; readonly priorite?: 'p1' | 'p2' | 'p3' }>(initiatives: readonly T[]): readonly T[] =>
  initiatives.toSorted((x, y) => {
    if (x.portefeuille !== y.portefeuille) {
      if (x.portefeuille === null) return 1
      if (y.portefeuille === null) return -1
      return comparer(x.portefeuille, y.portefeuille)
    }
    return RANG_PRIORITE[x.priorite ?? 'p3'] - RANG_PRIORITE[y.priorite ?? 'p3'] || comparerIds(x.id, y.id)
  })

/** La matrice doit-elle refuser de s'afficher sans filtre de portefeuille ? */
export const filtreObligatoire = (total: number, portefeuillesFiltres: readonly string[]): boolean => total > SEUIL_FILTRE_OBLIGATOIRE && portefeuillesFiltres.length === 0

/** Score cumulé des adhérences **non qualifiées** de chaque initiative (proposées ou à requalifier) : « les plus adhérentes ». */
export const scoresCumules = (adherences: readonly Pick<AdherenceDetectee, 'a' | 'b' | 'score' | 'etat'>[]): ReadonlyMap<string, number> => {
  const m = new Map<string, number>()
  for (const r of adherences) {
    if (r.etat === 'qualifiee') continue
    m.set(r.a, (m.get(r.a) ?? 0) + r.score)
    m.set(r.b, (m.get(r.b) ?? 0) + r.score)
  }
  return m
}

/** Un conflit est « ouvert » tant que sa décision d'arbitrage n'est pas tranchée : brouillon ou soumise, ou aucune décision tracée (prudent). */
export const conflitOuvert = (qualification: QualificationAdherence | null, statutDecision: string | null): boolean =>
  qualification === 'conflit' && (statutDecision === null || statutDecision === 'brouillon' || statutDecision === 'soumise')

/** Initiatives les plus adhérentes : score cumulé décroissant, puis ID ; les scores nuls n'y figurent pas. */
export const plusAdherentes = (scores: ReadonlyMap<string, number>, n: number): readonly { readonly id: string; readonly score: number }[] =>
  [...scores].filter(([, s]) => s > 0).map(([id, score]) => ({ id, score })).sort((x, y) => y.score - x.score || comparerIds(x.id, y.id)).slice(0, n)

// --- Lecture de la matrice : intensité des scores et conflits de priorité (règles servies, jamais recalculées par le front) ---

/** Le seuil « élevé » d'un score vaut ce facteur fois le seuil de proposition du paramétrage (puce foncée au-dessus, pâle en dessous). */
export const FACTEUR_SCORE_ELEVE = 2.5

export const scoreAdherenceEleve = (score: number, seuil: number): boolean => score >= Math.max(1, seuil) * FACTEUR_SCORE_ELEVE

const RANG_PRIORITE = { p1: 1, p2: 2, p3: 3 } as const
export type PrioriteAdherence = keyof typeof RANG_PRIORITE

export type ConflitPriorite = {
  readonly source: string
  readonly cible: string
  readonly prioriteSource: PrioriteAdherence
  readonly prioriteCible: PrioriteAdherence
}

/** Conflit de priorité : le projet est plus prioritaire que son prérequis (priorité absente : P3). */
export const conflitDePriorite = (priorites: ReadonlyMap<string, PrioriteAdherence>, source: string, cible: string): boolean =>
  source !== cible && RANG_PRIORITE[priorites.get(cible) ?? 'p3'] > RANG_PRIORITE[priorites.get(source) ?? 'p3']

/**
 * Conflits de priorité : une ligne par couple (projet, prérequis) dont la dépendance est obligatoire (`bloquante`) et le prérequis moins
 * prioritaire que le projet. Les dépendances de plusieurs lots d'un même couple d'initiatives ne comptent qu'une fois. Rien n'est stocké.
 */
export const conflitsDePriorite = (
  initiatives: readonly { readonly id: string; readonly priorite: PrioriteAdherence }[],
  dependances: readonly { readonly sourceInitiative: string; readonly cibleInitiative: string; readonly criticite: string }[],
): readonly ConflitPriorite[] => {
  const priorites = new Map(initiatives.map((i) => [i.id, i.priorite] as const))
  const prio = (id: string): PrioriteAdherence => priorites.get(id) ?? 'p3'
  const vus = new Set<string>()
  const r: ConflitPriorite[] = []
  for (const d of dependances) {
    if (d.criticite !== 'bloquante' || !conflitDePriorite(priorites, d.sourceInitiative, d.cibleInitiative)) continue
    const cle = `${d.sourceInitiative}>${d.cibleInitiative}`
    if (vus.has(cle)) continue
    vus.add(cle)
    r.push({ source: d.sourceInitiative, cible: d.cibleInitiative, prioriteSource: prio(d.sourceInitiative), prioriteCible: prio(d.cibleInitiative) })
  }
  return r
}
