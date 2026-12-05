import { err, ExerciceId, exerciceSuivant, ok, passageExercice, type Exercice, type PassageExercice, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerRoadmap, type DepsRoadmap } from './roadmap-campagne.ts'
import { snapshotsDe, type DepsSnapshots } from './snapshots.ts'

// Passage d'exercice (UX-E04-F10) : aperçu de ce que `ouvrirExerciceSuivant` écrira. Le même calcul que la commande (RG-PAS-01 à 03, 07, 09), sans rien écrire.

export type DepsPassage = DepsRoadmap & DepsSnapshots

const Entree = z.strictObject({ exercice: ExerciceId })

/** L'exercice suivant tel qu'il existe dans l'index, ou nul. */
export const lireSuivant = async (deps: DepsPassage, e: Exercice): Promise<Exercice | null> => {
  const objet = await deps.index.lire(exerciceSuivant(e).id)
  return objet?.type === 'exercice' ? objet : null
}

/** Les clichés officiels du passage déjà pris : clôture de `e`, ouverture du suivant. */
export const clichesDuPassage = async (deps: DepsPassage, e: Exercice, suivant: Exercice | null): Promise<{ readonly cloture: boolean; readonly ouverture: boolean }> => {
  if (deps.cliches === undefined) return { cloture: false, ouverture: false }
  return {
    cloture: (await snapshotsDe(deps, e.id)).some((c) => c.nature === 'cloture_exercice'),
    ouverture: suivant !== null && (await snapshotsDe(deps, suivant.id)).some((c) => c.nature === 'ouverture_exercice'),
  }
}

/** Calcule l'aperçu d'un exercice (sans garde de rôle : les use cases l'appellent après la leur). */
export const calculerPassage = async (deps: DepsPassage, id: string): Promise<Result<{ readonly exercice: Exercice; readonly suivant: Exercice | null; readonly passage: PassageExercice; readonly cliches: { readonly cloture: boolean; readonly ouverture: boolean } }, ErreurCommande>> => {
  const charge = await chargerRoadmap(deps, id)
  if (!charge.ok) return charge
  const { exercice, lignesHorizon } = charge.valeur
  const suivant = await lireSuivant(deps, exercice)
  const cliches = await clichesDuPassage(deps, exercice, suivant)
  return ok({ exercice, suivant, passage: passageExercice(exercice, suivant, lignesHorizon, cliches.cloture), cliches })
}

/** L'aperçu du passage vers l'exercice suivant : paramètres recopiés, run existant, engagés reconduits, reste à faire projeté, non retenues, alertes. Tout rôle reconnu peut lire. */
export const previsualiserPassageExercice =
  (deps: DepsPassage) =>
  async (entree: { exercice: string }): Promise<Result<PassageExercice, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserPassageExercice', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const calcule = await calculerPassage(deps, lu.data.exercice)
    return calcule.ok ? ok(calcule.valeur.passage) : calcule
  }
