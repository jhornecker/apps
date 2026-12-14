import {
  arbitrageBudgetaire, ClicheId, err, estActable, ExerciceId, InstanceId, ok, referenceActe,
  type Cliche, type ClicheBudget, type Decision, type Exercice, type Result,
  designeeAuteur,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import {
  actesDeLaCampagne, chargerSnapshot, photoCourante, resumeSnapshot, snapshotsDe,
  type DepsSnapshots, type ResumeSnapshot,
} from '../requetes/snapshots.ts'
import { autoriser } from '../securite/autoriser.ts'
import { figer, depotCliches } from './cliches.ts'
import { charger, creerAvecId, enEcriture, noterPersonne, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { evenementDecision } from './trace-decision.ts'

// Snapshots de la campagne (UX-E04-F04) : prendre, acter en décision d'arbitrage budgétaire. Écrits sous le verrou global.
// La restauration est retirée (RV33, lot L7) : un snapshot se lit, se compare et s'acte.

export const NOM_SNAPSHOT_MAX = 500
export const TITRE_ARBITRAGE_MAX = 300
export const CORPS_ARBITRAGE_MAX = 20_000

const EntreePrendre = z.strictObject({ exercice: ExerciceId, nom: z.string().trim().min(1).max(NOM_SNAPSHOT_MAX) })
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
  (deps: DepsSnapshots & Pick<DepsEcriture, 'correspondancePersonnes' | 'journalTechnique'>) =>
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
      // L'auteur du cliché n'est écrit par aucun objet : sa correspondance `sub → oid` est notée ici.
      await noterPersonne(deps, acces.valeur)
      return ok(resumeSnapshot(cliche.valeur as ClicheBudget<Cliche>, await actesDeLaCampagne(deps), true, deps.horloge.aujourdhui()))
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
          id, type: 'decision', typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: lu.data.titre, corps: lu.data.corps ?? '', decideur: designeeAuteur(auteur),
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
