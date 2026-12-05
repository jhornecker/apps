import {
  ageJours, alertesRestauration, arbitrageBudgetaire, ClicheId, comparerBudget, dernierSnapshot, err, estActable, estRestaurable, estSnapshot, ExerciceId, instantPhoto, ok,
  ordreSnapshots, photographierBudget, planRestauration, referenceActe, snapshotsActes,
  type AlerteRestauration, type BudgetCliche, type Cliche, type ClicheBudget, type ComparaisonBudget, type DateIso, type DecisionId, type Exercice, type Initiative,
  type InstanceId, type IniId, type LigneHistorique, type NatureCliche, type PlanRestauration, type Result, type SnapshotsActes, type StatutDecision,
} from '@cadre/domaine'
import { z } from 'zod'
import { depotCliches, type DepsCliches } from '../commandes/cliches.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { clichesDeLExercice, historiqueCampagne } from '../historique/campagne.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { calculerLignes, lireExerciceIndex } from './budget-initiative.ts'
import { tousVisibles } from './commun.ts'

// Snapshots de la campagne (UX-E04-F04) : un snapshot est un cliché dont la section `budget` est renseignée (V4-1). Lectures seulement ;
// les écritures sont dans `commandes/snapshots.ts`.

export type DepsSnapshots = DepsCliches

export type ResumeSnapshot = {
  readonly id: ClicheId
  /** Le nom donné au snapshot (le motif du cliché). */
  readonly nom: string
  readonly nature: NatureCliche
  readonly officiel: boolean
  readonly restaure: ClicheId | null
  readonly horodatage: string
  readonly auteur: string
  readonly ageJours: number
  readonly nbInitiatives: number
  readonly acte: { readonly decision: DecisionId; readonly titre: string } | null
  readonly restaurable: boolean
  readonly actable: boolean
}
export type ListeSnapshots = { readonly snapshots: readonly ResumeSnapshot[]; readonly dernier: ClicheId | null; readonly depuisDernierSnapshot: number }

export type PrevisualisationRestauration = {
  readonly snapshot: ResumeSnapshot
  /** Objets qui seront écrits : l'exercice (0 ou 1) et les initiatives. */
  readonly enveloppes: number
  readonly initiatives: number
  readonly apresLaPhoto: PlanRestauration['apresLaPhoto']
  readonly ignorees: PlanRestauration['ignorees']
  readonly prioritesConservees: readonly IniId[]
  readonly alertes: readonly AlerteRestauration[]
}

export type LigneArbitrageBudgetaire = {
  readonly decision: DecisionId
  readonly titre: string
  readonly statut: StatutDecision
  readonly seance: { readonly id: InstanceId; readonly titre: string; readonly date: string } | null
  readonly snapshot: { readonly id: ClicheId; readonly nom: string; readonly officiel: boolean }
  readonly synthese: ComparaisonBudget['synthese']
}

const EntreeExercice = z.strictObject({ exercice: ExerciceId })
const EntreeSnapshot = z.strictObject({ id: ClicheId })

/** Photo de l'état courant de la campagne (RG-SNP-01), sans écriture. */
export const photoCourante = async (deps: DepsSnapshots, exercice: Exercice): Promise<BudgetCliche> =>
  photographierBudget(exercice, await calculerLignes(deps, exercice))

/** Snapshots (clichés avec contenu budget) de l'exercice, du plus récent au plus ancien (RG-SNP-11). */
export const snapshotsDe = async (deps: DepsSnapshots, exercice: Exercice['id']): Promise<readonly ClicheBudget<Cliche>[]> =>
  ordreSnapshots((await clichesDeLExercice(deps, exercice)).filter((c): c is ClicheBudget<Cliche> => estSnapshot(c)))

/**
 * Le dernier snapshot de l'exercice et les modifications suivies depuis sa prise (toutes, ou toute la campagne sans snapshot) : le compteur de la
 * barre de campagne et les initiatives « modifiées depuis le dernier snapshot » de la grille (F05, F08). Partagé avec `listerSnapshots`.
 */
export const modificationsDepuisDernierSnapshot = async (
  deps: DepsSnapshots, exercice: Exercice, snapshots?: readonly ClicheBudget<Cliche>[],
): Promise<{ readonly dernier: ClicheBudget<Cliche> | null; readonly modifications: readonly LigneHistorique[] }> => {
  const dernier = dernierSnapshot(snapshots ?? (await snapshotsDe(deps, exercice.id)), exercice.id)
  return { dernier, modifications: await historiqueCampagne(deps, exercice, dernier === null ? {} : { depuis: instantPhoto(dernier) }) }
}

/** Snapshots actés : déduits des décisions `arbitrage_budgetaire` de l'index (RG-SNP-10). */
export const actesDeLaCampagne = async (deps: DepsSnapshots): Promise<SnapshotsActes> => snapshotsActes(await tousVisibles(deps, 'decision'))

/** Résumé d'un snapshot ; `ouvert` : l'exercice n'est pas clos (prendre, restaurer et acter sont alors refusés, V4-12). */
export const resumeSnapshot = (c: ClicheBudget<Cliche>, actes: SnapshotsActes, ouvert: boolean, aujourdhui: DateIso): ResumeSnapshot => ({
  id: c.id,
  nom: c.motif,
  nature: c.nature,
  officiel: c.officiel,
  restaure: c.restaure,
  horodatage: c.horodatage ?? c.date,
  auteur: c.auteur,
  ageJours: ageJours(c, aujourdhui),
  nbInitiatives: c.budget.initiatives.length,
  acte: actes.get(c.id) ?? null,
  restaurable: ouvert && estRestaurable(c),
  actable: ouvert && estActable(c, actes),
})

/** Lit un snapshot : ID valide, cliché existant, contenu budget présent. */
export const chargerSnapshot = async (deps: DepsSnapshots, id: string): Promise<Result<ClicheBudget<Cliche>, ErreurCommande>> => {
  const depot = depotCliches(deps)
  if (!depot.ok) return depot
  const valide = ClicheId.safeParse(id)
  if (!valide.success) return err(validation('id', 'id_invalide'))
  const cliche = await depot.valeur.lire(valide.data)
  if (cliche === undefined) return err({ code: 'objet_introuvable', id })
  return estSnapshot(cliche) ? ok(cliche) : err({ code: 'snapshot_sans_budget', id })
}

/** Les initiatives courantes lues dans le dépôt (source de vérité), pour la restauration. */
export const initiativesDuDepot = async (deps: DepsSnapshots): Promise<readonly Initiative[]> =>
  (await deps.depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative')

/** Plan et alertes d'une restauration (RG-SNP-04, RG-SNP-05), sans écriture : partagé par la prévisualisation et la commande. */
export const preparerPlan = async (deps: DepsSnapshots, cliche: ClicheBudget<Cliche>, exercice: Exercice, utilisateur: Utilisateur): Promise<{ plan: PlanRestauration; alertes: AlerteRestauration[] }> => {
  const plan = planRestauration(cliche.budget, exercice, await initiativesDuDepot(deps))
  const lignes = await historiqueCampagne(deps, exercice, { depuis: instantPhoto(cliche) })
  return { plan, alertes: alertesRestauration(cliche, deps.horloge.aujourdhui(), lignes, utilisateur.id) }
}

/** Snapshots d'un exercice, du plus récent au plus ancien, avec les actes, le dernier et le compteur de modifications depuis. */
export const listerSnapshots =
  (deps: DepsSnapshots) =>
  async (entree: { exercice: string }): Promise<Result<ListeSnapshots, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerSnapshots', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeExercice.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    const snapshots = await snapshotsDe(deps, exercice.valeur.id)
    const actes = await actesDeLaCampagne(deps)
    const { dernier, modifications } = await modificationsDepuisDernierSnapshot(deps, exercice.valeur, snapshots)
    const ouvert = exercice.valeur.statut !== 'clos'
    return ok({
      snapshots: snapshots.map((c) => resumeSnapshot(c, actes, ouvert, deps.horloge.aujourdhui())),
      dernier: dernier?.id ?? null,
      depuisDernierSnapshot: modifications.length,
    })
  }

/** Le snapshot comparé à l'état courant de la campagne (RG-SNP-02) : « Comparer à la version courante ». */
export const comparerSnapshot =
  (deps: DepsSnapshots) =>
  async (entree: { id: string }): Promise<Result<{ readonly snapshot: ResumeSnapshot; readonly comparaison: ComparaisonBudget }, ErreurCommande>> => {
    const acces = autoriser(deps, 'comparerSnapshot', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeSnapshot.safeParse(entree)
    if (!lu.success) return err(validation('id', 'id_invalide'))
    const cliche = await chargerSnapshot(deps, lu.data.id)
    if (!cliche.ok) return cliche
    const exercice = await lireExerciceIndex(deps, cliche.valeur.budget.exercice)
    if (!exercice.ok) return exercice
    const courante = await photoCourante(deps, exercice.valeur)
    return ok({
      snapshot: resumeSnapshot(cliche.valeur, await actesDeLaCampagne(deps), exercice.valeur.statut !== 'clos', deps.horloge.aujourdhui()),
      comparaison: comparerBudget(cliche.valeur.budget, courante),
    })
  }

/** Garde commune de la restauration : snapshot restaurable (RG-SNP-03) et exercice encore ouvert. Rend le cliché et l'exercice du dépôt. */
export const snapshotRestaurable = async (deps: DepsSnapshots, id: string): Promise<Result<{ cliche: ClicheBudget<Cliche>; exercice: Exercice }, ErreurCommande>> => {
  const lu = EntreeSnapshot.safeParse({ id })
  if (!lu.success) return err(validation('id', 'id_invalide'))
  const cliche = await chargerSnapshot(deps, lu.data.id)
  if (!cliche.ok) return cliche
  if (cliche.valeur.officiel) return err({ code: 'snapshot_officiel_non_restaurable', id })
  const exercice = await deps.depot.lire(cliche.valeur.budget.exercice)
  if (!exercice.ok || exercice.valeur.type !== 'exercice') return err({ code: 'objet_introuvable', id: cliche.valeur.budget.exercice })
  if (exercice.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.valeur.id, statut: exercice.valeur.statut })
  return ok({ cliche: cliche.valeur, exercice: exercice.valeur })
}

/** Ce que ferait la restauration (objets écrits, initiatives ignorées ou créées depuis, P1 conservées, alertes) : rien n'est écrit. */
export const preparerRestauration =
  (deps: DepsSnapshots) =>
  async (entree: { id: string }): Promise<Result<PrevisualisationRestauration, ErreurCommande>> => {
    const acces = autoriser(deps, 'preparerRestauration', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const garde = await snapshotRestaurable(deps, entree.id)
    if (!garde.ok) return garde
    const { plan, alertes } = await preparerPlan(deps, garde.valeur.cliche, garde.valeur.exercice, acces.valeur)
    return ok({
      snapshot: resumeSnapshot(garde.valeur.cliche, await actesDeLaCampagne(deps), true, deps.horloge.aujourdhui()),
      enveloppes: plan.exercice === null ? 0 : 1,
      initiatives: plan.initiatives.length,
      apresLaPhoto: plan.apresLaPhoto,
      ignorees: plan.ignorees,
      prioritesConservees: plan.prioritesConservees,
      alertes,
    })
  }

/** Ce que porterait l'acte d'un snapshot : le snapshot de référence (RG-SNP-08) et le différentiel depuis cette référence (RG-SNP-09). */
export type PrevisualisationActe = {
  readonly snapshot: ResumeSnapshot
  /** Snapshot de référence ; `decision` : la décision d'arbitrage qui l'a acté (`null` pour un officiel ou le plus ancien). `null` sans référence. */
  readonly reference: { readonly id: ClicheId; readonly nom: string; readonly officiel: boolean; readonly decision: DecisionId | null } | null
  readonly comparaison: ComparaisonBudget
}

/** Prévisualise l'acte d'un snapshot (V4-11), avant confirmation : rien n'est écrit. Mêmes refus que `acterSnapshot` pour un snapshot non actable. */
export const previsualiserActe =
  (deps: DepsSnapshots) =>
  async (entree: { id: string }): Promise<Result<PrevisualisationActe, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserActe', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeSnapshot.safeParse(entree)
    if (!lu.success) return err(validation('id', 'id_invalide'))
    const cliche = await chargerSnapshot(deps, lu.data.id)
    if (!cliche.ok) return cliche.erreur.code === 'snapshot_sans_budget' ? err({ code: 'snapshot_non_actable', id: lu.data.id }) : cliche
    const exercice = await lireExerciceIndex(deps, cliche.valeur.budget.exercice)
    if (!exercice.ok) return exercice
    const actes = await actesDeLaCampagne(deps)
    const deja = actes.get(cliche.valeur.id)
    if (deja !== undefined) return err({ code: 'snapshot_deja_acte', id: cliche.valeur.id, decision: deja.decision })
    if (!estActable(cliche.valeur, actes)) return err({ code: 'snapshot_non_actable', id: cliche.valeur.id })
    const snapshots = await snapshotsDe(deps, exercice.valeur.id)
    const reference = referenceActe(snapshots, cliche.valeur, actes)
    const arbitrage = arbitrageBudgetaire(cliche.valeur, reference)
    return ok({
      snapshot: resumeSnapshot(cliche.valeur, actes, exercice.valeur.statut !== 'clos', deps.horloge.aujourdhui()),
      reference: reference === null ? null : { id: reference.id, nom: reference.motif, officiel: reference.officiel, decision: actes.get(reference.id)?.decision ?? null },
      comparaison: arbitrage.comparaison,
    })
  }

/** Décisions d'arbitrage budgétaire de l'exercice, la plus récente d'abord, avec leur séance, leur snapshot et la synthèse du différentiel. */
export const listerArbitragesBudgetaires =
  (deps: DepsSnapshots) =>
  async (entree: { exercice: string }): Promise<Result<readonly LigneArbitrageBudgetaire[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerArbitragesBudgetaires', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeExercice.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    const cliches = new Map((await clichesDeLExercice(deps, exercice.valeur.id)).map((c) => [c.id, c] as const))
    const lignes: LigneArbitrageBudgetaire[] = []
    for (const d of (await tousVisibles(deps, 'decision')).toSorted((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))) {
      const arbitrage = d.arbitrageBudgetaire
      if (d.typeDecision !== 'arbitrage_budgetaire' || arbitrage === null || arbitrage.exercice !== exercice.valeur.id) continue
      const lien = d.liens.find((l) => l.type === 'inscrit_a')
      const seance = lien === undefined ? undefined : await deps.index.lire(lien.cible as InstanceId)
      const cliche = cliches.get(arbitrage.snapshot)
      lignes.push({
        decision: d.id,
        titre: d.titre,
        statut: d.statut,
        seance: seance?.type === 'instance' ? { id: seance.id, titre: seance.titre, date: seance.date } : null,
        snapshot: { id: arbitrage.snapshot, nom: cliche?.motif ?? arbitrage.snapshot, officiel: cliche?.officiel ?? false },
        synthese: arbitrage.comparaison.synthese,
      })
    }
    return ok(lignes)
  }
