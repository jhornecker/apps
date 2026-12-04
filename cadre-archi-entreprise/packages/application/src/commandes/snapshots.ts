import {
  arbitrageBudgetaire, ClicheId, err, estActable, ExerciceId, InstanceId, ok, referenceActe, snapshotAvantRestauration,
  type Cliche, type ClicheBudget, type Decision, type Exercice, type Initiative, type ObjetId, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import {
  actesDeLaCampagne, chargerSnapshot, photoCourante, preparerPlan, resumeSnapshot, snapshotRestaurable, snapshotsDe,
  type DepsSnapshots, type ResumeSnapshot, type PrevisualisationRestauration,
} from '../requetes/snapshots.ts'
import { autoriser } from '../securite/autoriser.ts'
import { figer, depotCliches } from './cliches.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, noteAction, preparer, prochainId, validation, type ErreurCommande } from './commun.ts'
import { evenementDecision } from './trace-decision.ts'

// Snapshots de la campagne (UX-E04-F04) : prendre, restaurer, acter en décision d'arbitrage budgétaire. Écrits sous le verrou global.

export const NOM_SNAPSHOT_MAX = 500
export const TITRE_ARBITRAGE_MAX = 300
export const CORPS_ARBITRAGE_MAX = 20_000

const EntreePrendre = z.strictObject({ exercice: ExerciceId, nom: z.string().trim().min(1).max(NOM_SNAPSHOT_MAX) })
const EntreeRestaurer = z.strictObject({ id: ClicheId })
const EntreeActer = z.strictObject({
  id: ClicheId,
  seance: InstanceId,
  titre: z.string().trim().min(1).max(TITRE_ARBITRAGE_MAX),
  corps: z.string().max(CORPS_ARBITRAGE_MAX).optional(),
})

const invalide = (erreur: z.ZodError): ErreurCommande => {
  const chemin = erreur.issues[0]?.path.join('.') ?? ''
  return validation(chemin, chemin === 'nom' || chemin === 'titre' ? 'motif_requis' : 'valeur_invalide')
}

/** Charge l'exercice du dépôt et le refuse s'il est clos (V4-12). */
const exerciceOuvert = async (deps: DepsSnapshots, id: string): Promise<Result<Exercice, ErreurCommande>> => {
  const lu = await charger(deps.depot, id, 'exercice')
  if (!lu.ok) return lu
  return lu.valeur.statut === 'clos' ? err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut }) : ok(lu.valeur)
}

export type EntreePrendreSnapshot = { exercice: string; nom: string }

/** Fige l'état de la campagne (enveloppes, montants, priorités) sous un nom : un cliché manuel avec contenu budget. */
export const prendreSnapshot =
  (deps: DepsSnapshots) =>
  async (entree: EntreePrendreSnapshot): Promise<Result<ResumeSnapshot, ErreurCommande>> => {
    const acces = autoriser(deps, 'prendreSnapshot', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const lu = EntreePrendre.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    return enEcriture(async () => {
      const exercice = await exerciceOuvert(deps, lu.data.exercice)
      if (!exercice.ok) return exercice
      const budget = await photoCourante(deps, exercice.valeur)
      const cliche = await figer(deps, depot.valeur, { motif: lu.data.nom, auteur: acces.valeur.id, budget: { nature: 'manuel', officiel: false, restaure: null, budget } })
      if (!cliche.ok) return cliche
      return ok(resumeSnapshot(cliche.valeur as ClicheBudget<Cliche>, await actesDeLaCampagne(deps), true, deps.horloge.aujourdhui()))
    })
  }

export type ResultatRestauration = Omit<PrevisualisationRestauration, 'snapshot'> & { readonly auto: ClicheId; readonly ecrits: readonly ObjetId[] }

/**
 * Remet en place le snapshot (V4-7) : enveloppes puis, pour chaque initiative de la photo, priorité (sauf P1 classée), statut budget,
 * sous-enveloppes, coût alloué, run et étalement ; jamais la planification. Un snapshot automatique est pris **avant** toute écriture
 * (V4-8) ; un officiel ne se restaure pas (V4-3). Écritures successives sous le verrou, chacune historisée (V4-10).
 */
export const restaurerSnapshot =
  (deps: DepsSnapshots) =>
  async (entree: { id: string }): Promise<Result<ResultatRestauration, ErreurCommande>> => {
    const acces = autoriser(deps, 'restaurerSnapshot', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const lu = EntreeRestaurer.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const garde = await snapshotRestaurable(deps, lu.data.id)
      if (!garde.ok) return garde
      const { cliche, exercice } = garde.valeur
      const indexe = await lireExerciceIndex(deps, exercice.id)
      if (!indexe.ok) return indexe
      // (1) Snapshot automatique, avant toute écriture : en cas d'échec, rien n'est restauré.
      const auto = snapshotAvantRestauration(cliche)
      const pris = await figer(deps, depot.valeur, { motif: auto.motif, auteur, budget: { nature: auto.nature, officiel: auto.officiel, restaure: auto.restaure, budget: await photoCourante(deps, indexe.valeur) } })
      if (!pris.ok) return pris
      // (2) Plan sur l'état relu sous le verrou, alertes calculées avant d'écrire.
      const { plan, alertes } = await preparerPlan(deps, cliche, exercice, acces.valeur)
      const note = noteAction('restaurerSnapshot', { snapshot: cliche.id })
      const ecrits: ObjetId[] = []
      const partielle = (echec: string): Result<never, ErreurCommande> => err({ code: 'restauration_partielle', snapshot: cliche.id, auto: pris.valeur.id, ecrits, echec })
      // (3) L'exercice, puis chaque initiative rendue par le plan.
      if (plan.exercice !== null) {
        const prepare = await preparer(deps, { ...exercice, ...plan.exercice }, auteur)
        if (!prepare.ok) return partielle(exercice.id)
        const ecrit = await ecrireObjet(deps, prepare.valeur, auteur, note)
        if (!ecrit.ok) return partielle(exercice.id)
        ecrits.push(exercice.id)
      }
      for (const { id, champs } of plan.initiatives) {
        const courante = await charger(deps.depot, id, 'initiative')
        if (!courante.ok) return partielle(id)
        const prepare = await preparer(deps, { ...courante.valeur, ...champs } satisfies Initiative, auteur)
        if (!prepare.ok) return partielle(id)
        const ecrit = await ecrireObjet(deps, prepare.valeur, auteur, note)
        if (!ecrit.ok) return partielle(id)
        ecrits.push(id)
      }
      return ok({
        enveloppes: plan.exercice === null ? 0 : 1,
        initiatives: plan.initiatives.length,
        apresLaPhoto: plan.apresLaPhoto,
        ignorees: plan.ignorees,
        prioritesConservees: plan.prioritesConservees,
        alertes,
        auto: pris.valeur.id,
        ecrits,
      })
    })
  }

export type EntreeActerSnapshot = { id: string; seance: string; titre: string; corps?: string | undefined }

/**
 * Acte un snapshot manuel en décision d'arbitrage budgétaire (V4-11) : décision `acceptee`, rattachée à la séance par `inscrit_a`, qui
 * porte le différentiel depuis le snapshot de référence (RG-SNP-08, RG-SNP-09). Un snapshot s'acte une seule fois ; séance obligatoire.
 */
export const acterSnapshot =
  (deps: DepsSnapshots) =>
  async (entree: EntreeActerSnapshot): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'acterSnapshot', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const lu = EntreeActer.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const cliche = await chargerSnapshot(deps, lu.data.id)
      if (!cliche.ok) return cliche.erreur.code === 'snapshot_sans_budget' ? err({ code: 'snapshot_non_actable', id: lu.data.id }) : cliche
      const seance = await charger(deps.depot, lu.data.seance, 'instance')
      if (!seance.ok) return seance
      const exercice = await exerciceOuvert(deps, cliche.valeur.budget.exercice)
      if (!exercice.ok) return exercice
      const actes = await actesDeLaCampagne(deps)
      const deja = actes.get(cliche.valeur.id)
      if (deja !== undefined) return err({ code: 'snapshot_deja_acte', id: cliche.valeur.id, decision: deja.decision })
      if (!estActable(cliche.valeur, actes)) return err({ code: 'snapshot_non_actable', id: cliche.valeur.id })
      const arbitrage = arbitrageBudgetaire(cliche.valeur, referenceActe(await snapshotsDe(deps, exercice.valeur.id), cliche.valeur, actes))
      const aujourdhui = deps.horloge.aujourdhui()
      const id = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps, id,
        {
          id, type: 'decision', typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: lu.data.titre, corps: lu.data.corps ?? '', decideur: auteur,
          typeInstance: seance.valeur.typeInstance, portefeuille: seance.valeur.portefeuille, dateDecision: aujourdhui, arbitrageBudgetaire: arbitrage,
          liens: [{ type: 'inscrit_a', cible: seance.valeur.id, ordre: null, dureeMin: null, issue: 'accepte' }],
          trace: [evenementDecision({ statut: 'brouillon' }, { date: aujourdhui, auteur }, { nature: 'issue', vers: 'acceptee', motif: '', issue: 'accepte', revue: seance.valeur.id })],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
