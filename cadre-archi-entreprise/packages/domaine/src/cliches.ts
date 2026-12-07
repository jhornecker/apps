import { z } from 'zod'
import { consoliderInitiative, indexDe, periodeDe, Trimestre } from './consolidation.ts'
import { ETATS_ROADMAP, SelectionPortefeuille, type Roadmap } from './compositions.ts'
import { ClicheId, IniId, ScnId } from './id.ts'
import { BudgetCliche, NatureCliche } from './budget-snapshots.ts'
import { CRITICITES_DEPENDANCE, NATURES_DEPENDANCE } from './dependances.ts'
import type { LotInitiative } from './lots.ts'
import { Personne } from './objets/commun.ts'
import { StatutScenario, type CleLot } from './objets/scenario.ts'
import { CodeParametre } from './portefeuilles.ts'
import { DateIso, Instant } from './temps.ts'

/** `ClicheId` vit dans `id.ts` (UX-E04-F04) ; réexporté ici pour ne casser aucun import. */
export { ClicheId }

const PeriodeCliche = z.strictObject({ debut: Trimestre, fin: Trimestre })
const CleLotCliche = z.string().regex(/^INI-\d{3,}(?:-L[1-9]\d{0,3})?$/)

/** Dépendance d'un lot au moment du cliché (copie du lien `depend_de`). */
const DependanceCliche = z.strictObject({
  cible: z.string().regex(/^INI-\d{3,}(?:-L[1-9]\d{0,3})?$/),
  nature: z.enum(NATURES_DEPENDANCE),
  criticite: z.enum(CRITICITES_DEPENDANCE),
})
export type DependanceCliche = z.infer<typeof DependanceCliche>

const LotCliche = z.strictObject({
  lot: CleLotCliche,
  initiative: IniId,
  debut: Trimestre,
  duree: z.number().int().min(1).max(40),
  fin: Trimestre,
  dependances: z.array(DependanceCliche).max(50),
})
export type LotCliche = z.infer<typeof LotCliche>

const PortefeuilleCliche = z.strictObject({
  portefeuille: CodeParametre,
  /** `scenario`, `souhaite` ou `initiatives` (UX-E12-F01, dates des initiatives) ; avec `scenario`, son ID, son titre et son statut au moment du cliché. */
  source: z.enum(['scenario', 'souhaite', 'initiatives']),
  scenario: ScnId.nullable(),
  titreScenario: z.string().nullable(),
  statutScenario: StatutScenario.nullable(),
  elu: ScnId.nullable(),
  lots: z.array(LotCliche).max(5000),
})
export type PortefeuilleCliche = z.infer<typeof PortefeuilleCliche>

const InitiativeCliche = z.strictObject({
  id: IniId,
  portefeuille: CodeParametre.nullable(),
  /** Priorité et rang en vigueur au moment du cliché (L4-E05) ; nuls pour un cliché d'avant la priorisation. */
  priorite: z.string().nullable(),
  rang: z.number().int().nullable(),
  periode: PeriodeCliche.nullable(),
  avancement: z.strictObject({ livres: z.number().int(), total: z.number().int() }),
  etatExecution: z.enum(['non_demarree', 'en_cours', 'livree']),
})
export type InitiativeCliche = z.infer<typeof InitiativeCliche>

/** Cliché : image complète de la roadmap à une date, avec un motif. Jamais modifié (RG-SCN-04). */
export const Cliche = z.strictObject({
  id: ClicheId,
  date: DateIso,
  auteur: Personne,
  motif: z.string().trim().min(1).max(500),
  /** Ce que chaque portefeuille affichait (ID de scénario ou `souhaite`). */
  composition: z.array(SelectionPortefeuille).max(100),
  etat: z.enum(ETATS_ROADMAP),
  simules: z.array(CodeParametre).max(100),
  nonArbitres: z.array(CodeParametre).max(100),
  portefeuilles: z.array(PortefeuilleCliche).max(100),
  initiatives: z.array(InitiativeCliche).max(5000),
  /** Verdicts « ça rentre ? » : extension Capacité, vides tant qu'elle n'existe pas. */
  verdicts: z.array(z.strictObject({ portefeuille: CodeParametre, verdict: z.string() })).max(100),
  /** Instant de la prise (ordre, âge, « modifications depuis ») ; nul pour un cliché d'avant : `date` fait foi (UX-E04-F04). */
  horodatage: Instant.nullable().default(null),
  nature: NatureCliche.default('manuel'),
  officiel: z.boolean().default(false),
  /** Snapshot restauré, pour un snapshot `avant_restauration`. */
  restaure: ClicheId.nullable().default(null),
  /** Contenu budget de la campagne ; nul : cliché de roadmap seul (L4-E08). */
  budget: BudgetCliche.nullable().default(null),
}).superRefine((c, ctx) => {
  if (c.officiel && c.nature !== 'ouverture_exercice' && c.nature !== 'cloture_exercice') ctx.addIssue({ code: 'custom', path: ['officiel'], message: 'officiel_exige_ouverture' })
  if ((c.restaure !== null) !== (c.nature === 'avant_restauration')) ctx.addIssue({ code: 'custom', path: ['restaure'], message: 'restaure_exige_avant_restauration' })
  if (c.nature !== 'manuel' && c.budget === null) ctx.addIssue({ code: 'custom', path: ['budget'], message: 'budget_requis' })
})
export type Cliche = z.infer<typeof Cliche>

/** Initiative vue par le cliché : ses lots portent les liens `depend_de` à copier. */
export type InitiativeAFiger = {
  readonly id: IniId
  readonly statut: string
  readonly portefeuille: string | null
  /** Priorité et rang en vigueur (L4-E05) : figés dans le cliché ; absents, ils restent nuls. */
  readonly priorite?: string | undefined
  readonly rang?: number | null | undefined
  readonly lots: readonly LotInitiative[]
}

const cleLot = (lot: string): string => lot

/**
 * Fige la roadmap : copie **complète** des placements (période calculée), des dépendances des lots, de la consolidation de chaque
 * initiative et de l'état, tels qu'affichés. Fonction pure : le cliché ne dépend plus de rien une fois construit.
 */
export const construireCliche = (entree: {
  readonly id: ClicheId
  readonly date: DateIso
  readonly auteur: string
  readonly motif: string
  readonly roadmap: Roadmap
  readonly initiatives: readonly InitiativeAFiger[]
  /** Snapshot de campagne (UX-E04-F04) : instant de la prise, nature, officiel, snapshot restauré, contenu budget. Absents : cliché de roadmap seul. */
  readonly horodatage?: Instant | null
  readonly nature?: NatureCliche
  readonly officiel?: boolean
  readonly restaure?: ClicheId | null
  readonly budget?: BudgetCliche | null
}): Cliche => {
  const lotsConnus = new Map<string, { initiative: IniId; lot: LotInitiative | null }>()
  for (const i of entree.initiatives) {
    if (i.lots.length === 0) lotsConnus.set(i.id, { initiative: i.id, lot: null })
    for (const l of i.lots) lotsConnus.set(l.id, { initiative: i.id, lot: l })
  }
  const portefeuilles: PortefeuilleCliche[] = entree.roadmap.portefeuilles.map((v) => ({
    portefeuille: v.portefeuille,
    source: v.source.type,
    scenario: v.source.type === 'scenario' ? v.source.id : null,
    titreScenario: v.source.type === 'scenario' ? v.source.titre : null,
    statutScenario: v.source.type === 'scenario' ? v.source.statut : null,
    elu: v.elu,
    lots: v.placements.flatMap((p) => {
      const connu = lotsConnus.get(p.lot)
      // Un placement dont le lot n'existe plus n'a ni initiative ni dépendances : il reste figé tel qu'affiché, rattaché à son ID.
      const initiative = connu?.initiative ?? (p.lot.replace(/-L\d+$/, '') as IniId)
      const dependances = (connu?.lot?.liens ?? []).flatMap((l) => (l.type === 'depend_de' ? [{ cible: l.cible, nature: l.nature, criticite: l.criticite }] : []))
      return [{ lot: cleLot(p.lot), initiative, debut: p.debut, duree: p.duree, fin: periodeDe(p).fin, dependances }]
    }),
  }))
  const placements = Object.fromEntries(entree.roadmap.portefeuilles.flatMap((v) => v.placements.map((p) => [p.lot, { debut: p.debut, duree: p.duree }] as const)))
  const initiatives: InitiativeCliche[] = entree.initiatives.map((i) => {
    const c = consoliderInitiative(i, { placements })
    return { id: i.id, portefeuille: i.portefeuille, priorite: i.priorite ?? null, rang: i.rang ?? null, periode: c.periode, avancement: c.avancement, etatExecution: c.etat }
  })
  return {
    id: entree.id,
    date: entree.date,
    auteur: entree.auteur,
    motif: entree.motif,
    composition: entree.roadmap.portefeuilles.map((v) => ({ portefeuille: v.portefeuille, choix: v.source.type === 'scenario' ? v.source.id : v.source.type })),
    etat: entree.roadmap.etat,
    simules: [...entree.roadmap.raisons.simules],
    nonArbitres: [...entree.roadmap.raisons.nonArbitres],
    portefeuilles,
    initiatives: initiatives.toSorted((a, b) => (a.id < b.id ? -1 : 1)),
    verdicts: [],
    horodatage: entree.horodatage ?? null,
    nature: entree.nature ?? 'manuel',
    officiel: entree.officiel ?? false,
    restaure: entree.restaure ?? null,
    budget: entree.budget ?? null,
  }
}

// --- Comparaison ---------------------------------------------------------------------------------------------------------

export type PlacementComparaison = { readonly portefeuille: string; readonly debut: string; readonly duree: number; readonly fin: string }
export type LotGlisse = {
  readonly lot: string
  readonly avant: PlacementComparaison
  readonly apres: PlacementComparaison
  /** Écart de début et de fin en trimestres (positif : plus tard). */
  readonly ecartDebut: number
  readonly ecartFin: number
}
export type Comparaison = {
  /** Placés aujourd'hui, absents du cliché. */
  readonly apparus: readonly (PlacementComparaison & { readonly lot: string })[]
  /** Dans le cliché, plus placés aujourd'hui. */
  readonly disparus: readonly (PlacementComparaison & { readonly lot: string })[]
  /** Placés des deux côtés, avec un début, une durée ou un portefeuille différents. */
  readonly glisses: readonly LotGlisse[]
  /** Nombre de lots placés des deux côtés et inchangés. */
  readonly inchanges: number
  readonly etat: { readonly avant: Cliche['etat']; readonly apres: Cliche['etat'] }
}

type Courant = { readonly portefeuille: string; readonly placements: readonly { readonly lot: CleLot | string; readonly debut: string; readonly duree: number }[] }

const aplatirCliche = (c: Cliche): Map<string, PlacementComparaison> =>
  new Map(c.portefeuilles.flatMap((p) => p.lots.map((l) => [l.lot, { portefeuille: p.portefeuille, debut: l.debut, duree: l.duree, fin: l.fin }] as const)))

const aplatirCourant = (courant: readonly Courant[]): Map<string, PlacementComparaison> =>
  new Map(courant.flatMap((p) => p.placements.map((l) => [l.lot, { portefeuille: p.portefeuille, debut: l.debut, duree: l.duree, fin: periodeDe({ debut: l.debut, duree: l.duree }).fin }] as const)))

const parLot = <T extends { readonly lot: string }>(liste: readonly T[]): readonly T[] => liste.toSorted((a, b) => {
  if (a.lot < b.lot) return -1
  if (a.lot > b.lot) return 1
  return 0
})

/**
 * « Comparer à un cliché » : ce qui a **glissé** (début, durée ou portefeuille différents), **apparu** et **disparu**, par lot.
 * Calcul pur et déterministe ; l'ordre est celui des ID de lots. `courant` : les placements affichés aujourd'hui, par portefeuille.
 */
export const comparerCliche = (cliche: Cliche, courant: readonly Courant[], etatCourant: Cliche['etat']): Comparaison => {
  const avant = aplatirCliche(cliche)
  const apres = aplatirCourant(courant)
  const apparus = [...apres].filter(([lot]) => !avant.has(lot)).map(([lot, p]) => ({ lot, ...p }))
  const disparus = [...avant].filter(([lot]) => !apres.has(lot)).map(([lot, p]) => ({ lot, ...p }))
  const glisses: LotGlisse[] = []
  let inchanges = 0
  for (const [lot, a] of avant) {
    const b = apres.get(lot)
    if (b === undefined) continue
    if (a.debut === b.debut && a.duree === b.duree && a.portefeuille === b.portefeuille) inchanges++
    else glisses.push({ lot, avant: a, apres: b, ecartDebut: indexDe(b.debut) - indexDe(a.debut), ecartFin: indexDe(b.fin) - indexDe(a.fin) })
  }
  return { apparus: parLot(apparus), disparus: parLot(disparus), glisses: parLot(glisses), inchanges, etat: { avant: cliche.etat, apres: etatCourant } }
}
