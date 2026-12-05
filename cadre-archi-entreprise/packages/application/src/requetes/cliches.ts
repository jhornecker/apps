import { ClicheId, comparerCliche, err, ok, snapshotsActes, type Cliche, type Comparaison, type DecisionId, type ExerciceId, type NatureCliche, type Result, type SnapshotsActes } from '@cadre/domaine'
import { depotCliches, type DepsCliches } from '../commandes/cliches.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, capaciteActive } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { calculerRoadmap, type EntreeRoadmap } from './compositions.ts'

export type ResumeCliche = {
  readonly id: ClicheId
  readonly date: string
  readonly auteur: string
  readonly motif: string
  readonly etat: Cliche['etat']
  /** Instant de la prise ; nul pour un cliché d'avant. */
  readonly horodatage: string | null
  readonly nature: NatureCliche
  readonly officiel: boolean
  /** Exercice d'un snapshot de campagne ; nul pour un cliché de roadmap seul. */
  readonly exercice: ExerciceId | null
  /** Décision d'arbitrage budgétaire qui acte ce snapshot (déduite de la décision, jamais stockée dans le cliché). */
  readonly acte: { readonly decision: DecisionId; readonly titre: string } | null
}

/** Snapshots actés, déduits des décisions `arbitrage_budgetaire` de l'index (V4-2) ; vide sans l'extension Budget. */
export const actesDeLIndex = async (deps: DepsCliches): Promise<SnapshotsActes> =>
  budgetActif(deps) ? snapshotsActes(await tousVisibles(deps, 'decision')) : new Map()

/** Résumé d'un cliché ; sans l'extension Budget, aucune notion de snapshot n'en sort (cliché de roadmap seul). */
export const resumeDe = (c: Cliche, actes: SnapshotsActes, budget: boolean): ResumeCliche => ({
  id: c.id, date: c.date, auteur: c.auteur, motif: c.motif, etat: c.etat, horodatage: c.horodatage,
  nature: budget ? c.nature : 'manuel',
  officiel: budget && c.officiel,
  exercice: budget && c.budget !== null ? c.budget.exercice : null,
  acte: budget ? (actes.get(c.id) ?? null) : null,
})

/** Sans l'extension Budget, le contenu budget d'un cliché n'est pas exposé. */
const sansBudget = (c: Cliche): Cliche => ({ ...c, budget: null, nature: 'manuel', officiel: false, restaure: null })

/** Clichés, du plus récent au plus ancien (résumés : le contenu complet se lit par `lireCliche`). */
export const listerCliches =
  (deps: DepsCliches) =>
  async (): Promise<Result<readonly ResumeCliche[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerCliches')
    if (!acces.ok) return acces
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const tous = await depot.valeur.lister()
    const actes = await actesDeLIndex(deps)
    return ok(tous.toSorted((a, b) => (a.id < b.id ? 1 : -1)).map((c) => resumeDe(c, actes, budgetActif(deps))))
  }

/** Un cliché, tel qu'il a été figé. Il se consulte et se compare ; il n'est jamais source de vérité. */
export const lireCliche =
  (deps: DepsCliches) =>
  async (entree: { id: string }): Promise<Result<Cliche, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCliche', entree.id)
    if (!acces.ok) return acces
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const id = ClicheId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const c = await depot.valeur.lire(id.data)
    if (c === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const sansVerdicts = capaciteActive(deps) ? c : { ...c, verdicts: [] }
    return ok(budgetActif(deps) ? sansVerdicts : sansBudget(sansVerdicts))
  }

export type ResultatComparaison = { readonly cliche: ResumeCliche; readonly comparaison: Comparaison }

/** « Comparer à un cliché » : la roadmap d'aujourd'hui (défaut, simulation ou composition enregistrée) contre le cliché. Rien n'est écrit. */
export const comparerAvecCliche =
  (deps: DepsCliches) =>
  async (entree: { id: string } & EntreeRoadmap): Promise<Result<ResultatComparaison, ErreurCommande>> => {
    const acces = autoriser(deps, 'comparerAvecCliche', entree.id)
    if (!acces.ok) return acces
    const lu = await lireCliche(deps)({ id: entree.id })
    if (!lu.ok) return lu
    const calcul = await calculerRoadmap(deps, { selection: entree.selection, composition: entree.composition })
    if (!calcul.ok) return calcul
    const c = lu.valeur
    return ok({
      cliche: resumeDe(c, await actesDeLIndex(deps), budgetActif(deps)),
      comparaison: comparerCliche(c, calcul.valeur.vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, placements: p.placements })), calcul.valeur.vue.etat),
    })
  }
