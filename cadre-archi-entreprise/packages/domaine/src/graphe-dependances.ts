import type { DecisionId, IniId } from './id.ts'
import { LotIniId } from './id.ts'
import { indexDe, periodeDe, periodeEnglobante, trimestreDe, trimestreDeDate, type NiveauAlerte, type Periode, type Placement, type Trimestre } from './consolidation.ts'
import { type CriticiteDependance, type DependanceDeclaree, type NatureDependance } from './dependances.ts'
import type { ErreurMetier } from './erreur.ts'
import type { Lien } from './liens.ts'
import { statutLotImplicite, type LotInitiative, type StatutLot } from './lots.ts'
import type { DateIso } from './temps.ts'

/**
 * Graphe des dépendances (spec-roadmap › Dépendances déclarées ; RG-DEP-01 à RG-DEP-06) : fonctions **pures et déterministes**,
 * sans lecture ni écriture. Les alertes sont calculées à chaque appel, jamais stockées, jamais bloquantes.
 */

export type LotDependance = Pick<LotInitiative, 'id' | 'titre' | 'statut' | 'livrables' | 'liens'>

/** Initiative vue par le graphe : seuls ces champs comptent (une `Initiative` en est un sous-type). */
export type InitiativeDependance = {
  readonly id: IniId
  readonly titre: string
  readonly statut: string
  readonly portefeuille: string | null
  readonly origine: string | null
  readonly lots: readonly LotDependance[]
  readonly liens: readonly Lien[]
}

/** Décision vue en tant que cible de dépendance. */
export type DecisionDependance = { readonly id: DecisionId; readonly statut: string; readonly titre: string }

export type ContexteDependances = {
  readonly aujourdhui: DateIso
  /** Placements de la **composition affichée**, par ID de lot (ID d'initiative pour le lot implicite). */
  readonly placements: Readonly<Record<string, Placement>>
  readonly decisions: readonly DecisionDependance[]
}

export const ALERTES_DEPENDANCE = ['prerequis_non_tenu', 'prerequis_en_retard', 'dependance_orpheline', 'decision_non_tranchee', 'cycle'] as const
export type AlerteDependance = (typeof ALERTES_DEPENDANCE)[number]

export const ETATS_DEPENDANCE = ['tenue', 'en_attente', 'non_evaluee', 'non_tenue', 'en_retard', 'orpheline', 'decision_non_tranchee', 'cycle'] as const
export type EtatDependance = (typeof ETATS_DEPENDANCE)[number]

const ALERTE_PAR_ETAT: Readonly<Partial<Record<EtatDependance, AlerteDependance>>> = {
  non_tenue: 'prerequis_non_tenu',
  en_retard: 'prerequis_en_retard',
  orpheline: 'dependance_orpheline',
  decision_non_tranchee: 'decision_non_tranchee',
  cycle: 'cycle',
}

/** Niveau d'une alerte de dépendance : `bloquante` rouge, `souhaitable` orange. */
export const niveauDependance = (criticite: CriticiteDependance): NiveauAlerte => (criticite === 'bloquante' ? 'rouge' : 'orange')

export type GenreNoeud = 'lot' | 'implicite' | 'initiative'

/** Unité qui dépend ou dont on dépend : un lot, le lot implicite d'une initiative sans lot, ou l'initiative agrégée (avec lots). */
export type NoeudDependance = {
  readonly id: string
  readonly initiative: IniId
  readonly genre: GenreNoeud
  readonly titre: string
  readonly statut: StatutLot
  readonly portefeuille: string | null
  readonly origine: string | null
}

const statutAgrege = (lots: readonly LotDependance[]): StatutLot => {
  const actifs = lots.filter((l) => l.statut !== 'abandonne')
  if (actifs.length === 0) return 'abandonne'
  if (actifs.every((l) => l.statut === 'livre')) return 'livre'
  if (actifs.some((l) => l.statut === 'en_cours' || l.statut === 'livre')) return 'en_cours'
  if (actifs.some((l) => l.statut === 'planifie')) return 'planifie'
  return 'a_planifier'
}

const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/** Nœuds du graphe : un par lot ; le lot implicite d'une initiative sans lot ; l'initiative agrégée d'une initiative avec lots. */
export const noeudsDependances = (initiatives: readonly InitiativeDependance[]): readonly NoeudDependance[] =>
  initiatives.toSorted((a, b) => comparer(a.id, b.id)).flatMap((i): NoeudDependance[] => {
    const base = { initiative: i.id, portefeuille: i.portefeuille, origine: i.origine }
    if (i.lots.length === 0) return [{ ...base, id: i.id, genre: 'implicite', titre: i.titre, statut: statutLotImplicite(i.statut) }]
    return [
      { ...base, id: i.id, genre: 'initiative', titre: i.titre, statut: statutAgrege(i.lots) },
      ...i.lots.map((l): NoeudDependance => ({ ...base, id: l.id, genre: 'lot', titre: l.titre, statut: l.statut })),
    ]
  })

/** Dépendance telle que déclarée : la source (nœud), la cible brute et les attributs. */
export type DeclarationDependance = {
  readonly source: string
  readonly sourceInitiative: IniId
  readonly genre: GenreNoeud
  readonly lien: DependanceDeclaree
}

const estDependDe = (l: { readonly type: string }): boolean => l.type === 'depend_de'

/** Toutes les dépendances déclarées : liens des lots, puis liens de l'initiative (lot implicite ou agrégée). */
export const dependancesDeclarees = (initiatives: readonly InitiativeDependance[]): readonly DeclarationDependance[] =>
  initiatives.toSorted((a, b) => comparer(a.id, b.id)).flatMap((i): DeclarationDependance[] => [
    ...i.lots.flatMap((l) => l.liens.filter(estDependDe).map((lien): DeclarationDependance => ({ source: l.id, sourceInitiative: i.id, genre: 'lot', lien: lien as DependanceDeclaree }))),
    ...i.liens.filter(estDependDe).map((lien): DeclarationDependance => ({ source: i.id, sourceInitiative: i.id, genre: i.lots.length === 0 ? 'implicite' : 'initiative', lien: lien as DependanceDeclaree })),
  ])

export type CibleResolue =
  | { readonly type: 'noeud'; readonly id: string; readonly initiative: IniId }
  | { readonly type: 'decision'; readonly id: string }
  | { readonly type: 'inconnue'; readonly id: string }

/**
 * RG-DEP-02 : une cible initiative est son **dernier lot** (dernier de la liste, même abandonné), ou son lot implicite. Nature
 * `livrable` : le lot dont les livrables contiennent le livrable attendu (sans casse), à défaut le dernier. Cible lot : ce lot.
 */
export const resoudreCible = (
  cible: string,
  initiatives: readonly InitiativeDependance[],
  decisions: readonly DecisionDependance[],
  livrableAttendu: string | null = null,
): CibleResolue => {
  if (LotIniId.safeParse(cible).success) {
    const i = initiatives.find((x) => x.lots.some((l) => l.id === cible))
    return i === undefined ? { type: 'inconnue', id: cible } : { type: 'noeud', id: cible, initiative: i.id }
  }
  const ini = initiatives.find((x) => x.id === cible)
  if (ini !== undefined) {
    if (ini.lots.length === 0) return { type: 'noeud', id: ini.id, initiative: ini.id }
    const mot = livrableAttendu?.trim().toLowerCase() ?? ''
    const porteur = mot === '' ? undefined : ini.lots.find((l) => (l.livrables ?? '').toLowerCase().includes(mot))
    const lot = porteur ?? ini.lots.at(-1)
    return lot === undefined ? { type: 'inconnue', id: cible } : { type: 'noeud', id: lot.id, initiative: ini.id }
  }
  return decisions.some((d) => d.id === cible) ? { type: 'decision', id: cible } : { type: 'inconnue', id: cible }
}

// --- Cycles (RG-DEP-01) ---

type Arete = { readonly de: string; readonly vers: string }

/** Composantes fortement connexes (Tarjan) ; l'ordre des nœuds et des voisins est trié : résultat stable. */
const composantes = (aretes: readonly Arete[]): ReadonlyMap<string, number> => {
  const voisins = new Map<string, string[]>()
  for (const { de, vers } of aretes) {
    voisins.set(de, [...(voisins.get(de) ?? []), vers])
    if (!voisins.has(vers)) voisins.set(vers, [])
  }
  for (const v of voisins.values()) v.sort(comparer)
  const index = new Map<string, number>()
  const bas = new Map<string, number>()
  const pile: string[] = []
  const surPile = new Set<string>()
  const comp = new Map<string, number>()
  let compteur = 0
  let numero = 0
  const visiter = (n: string): void => {
    index.set(n, compteur)
    bas.set(n, compteur)
    compteur += 1
    pile.push(n)
    surPile.add(n)
    for (const m of voisins.get(n) ?? []) {
      if (!index.has(m)) {
        visiter(m)
        bas.set(n, Math.min(bas.get(n) ?? 0, bas.get(m) ?? 0))
      } else if (surPile.has(m)) bas.set(n, Math.min(bas.get(n) ?? 0, index.get(m) ?? 0))
    }
    if (bas.get(n) === index.get(n)) {
      for (;;) {
        const m = pile.pop()
        if (m === undefined) break
        surPile.delete(m)
        comp.set(m, numero)
        if (m === n) break
      }
      numero += 1
    }
  }
  for (const n of [...voisins.keys()].sort(comparer)) if (!index.has(n)) visiter(n)
  return comp
}

/**
 * Cycles du graphe : pour chaque arête dont les deux extrémités sont dans une même composante (ou qui boucle sur elle-même), le
 * **chemin** le plus court qui la referme (`A → B → … → A`), clé `de>vers`. Les arêtes hors cycle n'y figurent pas.
 */
export const detecterCycles = (aretes: readonly Arete[]): ReadonlyMap<string, readonly string[]> => {
  const comp = composantes(aretes)
  const taille = new Map<number, number>()
  for (const c of comp.values()) taille.set(c, (taille.get(c) ?? 0) + 1)
  const dans = (a: Arete): boolean => a.de === a.vers || (comp.get(a.de) === comp.get(a.vers) && (taille.get(comp.get(a.de) ?? -1) ?? 0) > 1)
  const internes = aretes.filter(dans)
  const adjacence = new Map<string, string[]>()
  for (const a of internes) adjacence.set(a.de, [...(adjacence.get(a.de) ?? []), a.vers])
  for (const v of adjacence.values()) v.sort(comparer)
  const resultat = new Map<string, readonly string[]>()
  for (const a of internes) resultat.set(`${a.de}>${a.vers}`, a.de === a.vers ? [a.de, a.vers] : [a.de, ...cheminRetour(a, adjacence)])
  return resultat
}

/** Plus court chemin de `vers` à `de` dans la composante (parcours en largeur). */
const cheminRetour = (a: Arete, adjacence: ReadonlyMap<string, readonly string[]>): readonly string[] => {
  const parent = new Map<string, string | null>([[a.vers, null]])
  const file = [a.vers]
  while (file.length > 0 && !parent.has(a.de)) {
    const n = file.shift() ?? ''
    for (const m of adjacence.get(n) ?? []) if (!parent.has(m)) { parent.set(m, n); file.push(m) }
  }
  const retour: string[] = []
  for (let n: string | null | undefined = a.de; n !== null && n !== undefined; n = parent.get(n)) retour.unshift(n)
  return retour
}

// --- Calcul des dépendances ---

export type DependanceCalculee = {
  /** `source>cible` déclarée : unique (une dépendance par couple). */
  readonly id: string
  readonly source: string
  readonly sourceInitiative: IniId
  readonly sourceGenre: GenreNoeud
  readonly cible: string
  readonly cibleType: CibleResolue['type']
  /** Nœud ou décision visé après résolution (RG-DEP-02) ; `null` : cible introuvable. */
  readonly cibleResolue: string | null
  readonly cibleInitiative: IniId | null
  readonly nature: NatureDependance
  readonly criticite: CriticiteDependance
  readonly justification: string | null
  readonly livrableAttendu: string | null
  /** Dépendance proposée et pas encore confirmée par un humain. */
  readonly aConfirmer: boolean
  readonly etat: EtatDependance
  readonly alerte: { readonly code: AlerteDependance; readonly niveau: NiveauAlerte } | null
  /** Chemin du cycle (`A → B → … → A`), exclu des calculs de dates. */
  readonly cycle: readonly string[] | null
  readonly entrePortefeuilles: boolean
  /** Trimestres manquants pour tenir la nature (0 : tenue) ; `null` : une des deux périodes manque (RG-DEP-06). */
  readonly ecartTrimestres: number | null
  /** Premier trimestre où la source peut démarrer en respectant la dépendance ; `null` si non calculable. */
  readonly dateTenable: Trimestre | null
  readonly periodeSource: Periode | null
  readonly periodeCible: Periode | null
}

export type ResultatDependances = {
  readonly noeuds: readonly NoeudDependance[]
  readonly dependances: readonly DependanceCalculee[]
  readonly cycles: readonly (readonly string[])[]
}

const FINAUX: ReadonlySet<StatutLot> = new Set<StatutLot>(['livre', 'abandonne'])

/** Période d'un nœud dans la composition affichée ; l'initiative agrégée : du début le plus tôt à la fin la plus tardive de ses lots actifs. */
const periodeDuNoeud = (noeud: NoeudDependance, initiatives: readonly InitiativeDependance[], placements: ContexteDependances['placements']): Periode | null => {
  if (noeud.genre !== 'initiative') {
    const p = placements[noeud.id]
    return p === undefined ? null : periodeDe(p)
  }
  const lots = initiatives.find((i) => i.id === noeud.id)?.lots.filter((l) => l.statut !== 'abandonne') ?? []
  const periodes = lots.flatMap((l) => { const p = placements[l.id]; return p === undefined ? [] : [periodeDe(p)] })
  return periodeEnglobante(periodes)
}

/** Nœuds dont les lots portent la dépendance, pour les cycles : l'initiative agrégée vaut pour chacun de ses lots non abandonnés. */
const sourcesDeCycle = (d: DeclarationDependance, initiatives: readonly InitiativeDependance[]): readonly string[] =>
  d.genre === 'initiative' ? (initiatives.find((i) => i.id === d.source)?.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id) ?? []) : [d.source]

/** Écart (en trimestres) entre le début de la source et le trimestre de référence ; sans référence, rien n'est attendu et l'écart est nul. */
const ecartDepuis = (reference: number | null, debutSource: number): number => (reference === null ? 0 : Math.max(0, reference - debutSource))

const dateTenableDepuis = (reference: number | null, debutSource: number): Trimestre => trimestreDe(reference === null ? debutSource : Math.max(debutSource, reference))

/**
 * RG-DEP-01 à RG-DEP-06 : état et alerte de chaque dépendance déclarée, dans la composition affichée.
 * - cycle : exclue des calculs de dates (état `cycle`, chemin) ;
 * - cible abandonnée, introuvable, ou décision refusée ou dépréciée : orpheline ;
 * - décision non acceptée : alerte quand la source commence à moins d'un trimestre, ou est démarrée ;
 * - nature : `fin_debut` début de la source strictement après la fin de la cible ; `debut_debut` début ≥ début de la cible ;
 *   `livrable` : `fin_debut` sur le lot qui porte le livrable ; une cible livrée tient toujours ;
 * - en retard : la cible n'est pas livrée alors que sa fin (son début pour `debut_debut`) est passée ; son terme effectif est alors le
 *   trimestre courant, et l'alerte remplace « non tenu » ;
 * - source livrée ou abandonnée : aucune alerte de prérequis ; source sans période : seul le statut `en_cours` est contrôlé.
 * Niveau : `bloquante` rouge, `souhaitable` orange. Un écart assumé se traite par l'arbitrage puis par la requalification de la dépendance en `souhaitable`.
 */
export const calculerDependances = (initiatives: readonly InitiativeDependance[], contexte: ContexteDependances): ResultatDependances => {
  const noeuds = noeudsDependances(initiatives)
  const parId = new Map(noeuds.map((n) => [n.id, n]))
  const courant = indexDe(trimestreDeDate(contexte.aujourdhui))
  const resolues = dependancesDeclarees(initiatives).map((d) => ({ d, cible: resoudreCible(d.lien.cible, initiatives, contexte.decisions, d.lien.livrableAttendu) }))
  const orpheline = (c: CibleResolue): boolean => cibleOrpheline(c, parId, initiatives)

  // Cycles : arêtes entre nœuds de lots ; les cibles orphelines (abandonnées, introuvables) n'en font pas partie.
  const aretes: Arete[] = resolues
    .filter(({ cible }) => cible.type === 'noeud' && !orpheline(cible))
    .flatMap(({ d, cible }) => sourcesDeCycle(d, initiatives).map((de) => ({ de, vers: cible.id })))
  const cycles = detecterCycles(aretes)

  const dependances = resolues.map(({ d, cible }) => dependanceCalculee(d, cible, { initiatives, contexte, parId, courant, cycles, orpheline: orpheline(cible) }))
  const cheminsUniques = [...new Map(dependances.flatMap((x) => (x.cycle === null ? [] : [[x.cycle.join('>'), x.cycle] as const]))).values()]
  return { noeuds, dependances, cycles: cheminsUniques }
}

type ContexteCalcul = {
  readonly initiatives: readonly InitiativeDependance[]
  readonly contexte: ContexteDependances
  readonly parId: ReadonlyMap<string, NoeudDependance>
  readonly courant: number
  readonly cycles: ReadonlyMap<string, readonly string[]>
  readonly orpheline: boolean
}

/** Cible introuvable, ou nœud abandonné (ou d'une initiative abandonnée). */
const cibleOrpheline = (c: CibleResolue, parId: ReadonlyMap<string, NoeudDependance>, initiatives: readonly InitiativeDependance[]): boolean => {
  if (c.type === 'inconnue') return true
  if (c.type !== 'noeud') return false
  return (parId.get(c.id)?.statut ?? 'abandonne') === 'abandonne' || initiatives.find((i) => i.id === c.initiative)?.statut === 'abandonnee'
}

/** Trimestre requis pour la source, par nature, avec le terme effectif d'une cible en retard. */
const retardEtRequis = (nature: NatureDependance, cible: NoeudDependance | undefined, periodeCible: Periode | null, courant: number): { readonly retard: boolean; readonly requis: number | null } => {
  if (cible === undefined || periodeCible === null || cible.statut === 'livre') return { retard: false, requis: null }
  if (nature === 'debut_debut') {
    const retard = cible.statut !== 'en_cours' && indexDe(periodeCible.debut) < courant
    return { retard, requis: retard ? courant : indexDe(periodeCible.debut) }
  }
  const retard = indexDe(periodeCible.fin) < courant
  return { retard, requis: (retard ? courant : indexDe(periodeCible.fin)) + 1 }
}

const etatDecision = (decision: DecisionDependance | undefined, source: NoeudDependance, debutSource: number | null, courant: number): EtatDependance => {
  if (decision?.statut === 'rejetee' || decision?.statut === 'depreciee') return 'orpheline'
  if (decision?.statut === 'acceptee' || decision?.statut === 'remplacee') return 'tenue'
  return source.statut === 'en_cours' || (debutSource !== null && debutSource <= courant + 1) ? 'decision_non_tranchee' : 'en_attente'
}

type EntreeEtat = {
  readonly source: NoeudDependance | undefined
  readonly cible: CibleResolue
  readonly cibleNoeud: NoeudDependance | undefined
  readonly orpheline: boolean
  readonly enCycle: boolean
  readonly nature: NatureDependance
  readonly retard: boolean
  readonly horsDelai: boolean
  readonly debutSource: number | null
  readonly periodeSource: Periode | null
  readonly periodeCible: Periode | null
  readonly decisions: readonly DecisionDependance[]
  readonly courant: number
}

const etatNoeud = (e: EntreeEtat, source: NoeudDependance): EtatDependance => {
  if (e.cibleNoeud?.statut === 'livre') return 'tenue'
  const enCours = source.statut === 'en_cours'
  if (e.retard && (e.horsDelai || enCours)) return 'en_retard'
  const tenueParStatut = e.nature === 'debut_debut' && e.cibleNoeud?.statut === 'en_cours'
  if (e.horsDelai || (enCours && !tenueParStatut)) return 'non_tenue'
  return e.periodeSource === null || e.periodeCible === null ? 'non_evaluee' : 'tenue'
}

const etatDependance = (e: EntreeEtat): EtatDependance => {
  const { source, cible } = e
  if (e.enCycle) return 'cycle'
  if (source === undefined || FINAUX.has(source.statut)) return 'non_evaluee'
  if (e.orpheline) return 'orpheline'
  if (cible.type === 'decision') return etatDecision(e.decisions.find((x) => x.id === cible.id), source, e.debutSource, e.courant)
  return etatNoeud(e, source)
}

const entrePortefeuilles = (source: NoeudDependance | undefined, cible: NoeudDependance | undefined): boolean =>
  source?.portefeuille != null && cible?.portefeuille != null && source.portefeuille !== cible.portefeuille

const cheminDeCycleDe = (d: DeclarationDependance, cibleId: string, ctx: ContexteCalcul): readonly string[] | null =>
  [...sourcesDeCycle(d, ctx.initiatives)].sort(comparer).map((de) => ctx.cycles.get(`${de}>${cibleId}`)).find((c) => c !== undefined) ?? null

const periodeOuNull = (noeud: NoeudDependance | undefined, initiatives: readonly InitiativeDependance[], placements: ContexteDependances['placements']): Periode | null =>
  noeud === undefined ? null : periodeDuNoeud(noeud, initiatives, placements)

const alerteDe = (etat: EtatDependance, criticite: CriticiteDependance): DependanceCalculee['alerte'] => {
  const code = ALERTE_PAR_ETAT[etat]
  return code === undefined ? null : { code, niveau: niveauDependance(criticite) }
}

const dependanceCalculee = (d: DeclarationDependance, cible: CibleResolue, ctx: ContexteCalcul): DependanceCalculee => {
  const { initiatives, contexte, parId, courant } = ctx
  const source = parId.get(d.source)
  const cibleNoeud = cible.type === 'noeud' ? parId.get(cible.id) : undefined
  const periodeSource = periodeOuNull(source, initiatives, contexte.placements)
  const periodeCible = periodeOuNull(cibleNoeud, initiatives, contexte.placements)
  const { nature, criticite } = d.lien
  const cheminDeCycle = cheminDeCycleDe(d, cible.id, ctx)

  const { retard, requis } = retardEtRequis(nature, cibleNoeud, periodeCible, courant)
  const debutSource = periodeSource === null ? null : indexDe(periodeSource.debut)
  const horsDelai = requis !== null && debutSource !== null && debutSource < requis
  const etat = etatDependance({ source, cible, cibleNoeud, orpheline: ctx.orpheline, enCycle: cheminDeCycle !== null, nature, retard, horsDelai, debutSource, periodeSource, periodeCible, decisions: contexte.decisions, courant })

  const calculable = cheminDeCycle === null && cibleNoeud !== undefined && periodeSource !== null && periodeCible !== null && debutSource !== null
  const reference = cibleNoeud?.statut === 'livre' ? null : requis
  return {
    id: `${d.source}>${d.lien.cible}`,
    source: d.source,
    sourceInitiative: d.sourceInitiative,
    sourceGenre: d.genre,
    cible: d.lien.cible,
    cibleType: cible.type,
    cibleResolue: cible.type === 'inconnue' ? null : cible.id,
    cibleInitiative: cible.type === 'noeud' ? cible.initiative : null,
    nature,
    criticite,
    justification: d.lien.justification,
    livrableAttendu: d.lien.livrableAttendu,
    aConfirmer: d.lien.aConfirmer,
    etat,
    alerte: alerteDe(etat, criticite),
    cycle: cheminDeCycle,
    entrePortefeuilles: entrePortefeuilles(source, cibleNoeud),
    ecartTrimestres: calculable ? ecartDepuis(reference, debutSource) : null,
    dateTenable: calculable ? dateTenableDepuis(reference, debutSource) : null,
    periodeSource,
    periodeCible,
  }
}

// --- Lectures du résultat ---

/** Pire niveau d'alerte d'un ensemble de dépendances (`null` : aucune). */
export const pireNiveauDependances = (dependances: readonly DependanceCalculee[]): NiveauAlerte | null => {
  let pire: NiveauAlerte | null = null
  for (const d of dependances) {
    if (d.alerte === null) continue
    if (d.alerte.niveau === 'rouge') return 'rouge'
    pire = 'orange'
  }
  return pire
}

/** Dépendances dont la source est l'un de ces nœuds. */
export const dependDe = (r: ResultatDependances, sources: readonly string[]): readonly DependanceCalculee[] => r.dependances.filter((d) => sources.includes(d.source))

/** Dépendances qui visent l'un de ces nœuds (après résolution), ou la décision. */
export const requisPar = (r: ResultatDependances, cibles: readonly string[]): readonly DependanceCalculee[] => r.dependances.filter((d) => d.cibleResolue !== null && cibles.includes(d.cibleResolue))

/** Dépendances non tenues : celles qui portent une alerte, triées par criticité (rouge d'abord), début de la source, puis ID. */
export const dependancesNonTenues = (r: ResultatDependances): readonly DependanceCalculee[] =>
  r.dependances
    .filter((d) => d.alerte !== null)
    .toSorted((a, b) =>
      (a.alerte?.niveau === 'rouge' ? 0 : 1) - (b.alerte?.niveau === 'rouge' ? 0 : 1) ||
      (a.periodeSource === null ? Number.MAX_SAFE_INTEGER : indexDe(a.periodeSource.debut)) - (b.periodeSource === null ? Number.MAX_SAFE_INTEGER : indexDe(b.periodeSource.debut)) ||
      comparer(a.id, b.id),
    )

// --- Cohérence à l'enregistrement ---

/**
 * Auto-dépendances **résolues** (un lot qui dépend de sa propre initiative dont il est le dernier lot, une initiative qui dépend de son
 * propre lot) : refusées par la spec. `parmi` restreint le contrôle aux sources d'une initiative (les données déjà enregistrées d'une
 * autre initiative ne bloquent jamais une saisie).
 */
export const erreursDependances = (initiatives: readonly InitiativeDependance[], parmi?: IniId): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  for (const d of dependancesDeclarees(initiatives)) {
    if (parmi !== undefined && d.sourceInitiative !== parmi) continue
    const cible = resoudreCible(d.lien.cible, initiatives, [], d.lien.livrableAttendu)
    const propre = d.genre === 'initiative' && cible.type === 'noeud' && cible.initiative === d.sourceInitiative
    if ((cible.type === 'noeud' && cible.id === d.source) || propre) erreurs.push({ code: 'lien_vers_soi_meme', lien: 'depend_de', cible: d.lien.cible })
  }
  return erreurs
}
