import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, tjmDeLExercice, tjmDesNiveaux, type Exercice, type ExerciceCalcul, type ParametragePortefeuilles } from '@cadre/domaine'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'

// UX-E34 (RG-TJM-04) : l'exercice prêt au calcul. Tout site d'appel de `contexteMontants` passe par ici (le type `ExerciceCalcul` l'impose à la compilation) :
// la photo des TJM de l'exercice s'il en a une, sinon le Paramétrage courant. Sans lecteur câblé : défauts du domaine (global 700, aucune surcharge).

/** Ce que le helper lit : seulement le lecteur du Paramétrage des portefeuilles (facultatif). */
export type DepsTjmExercice = { readonly portefeuilles?: LecteurParametragePortefeuilles | undefined }

/** L'exercice et les TJM qui s'appliquent à lui, d'après un Paramétrage déjà lu (RG-TJM-04). */
export const exerciceCalculDepuis = (exercice: Exercice, parametrage: ParametragePortefeuilles): ExerciceCalcul => ({ ...exercice, tjm: tjmDeLExercice(exercice, tjmDesNiveaux(parametrage)) })

/** L'exercice et les TJM qui s'appliquent à lui (RG-TJM-04) : lit le Paramétrage courant. */
export const exerciceCalcul = async (deps: DepsTjmExercice, exercice: Exercice): Promise<ExerciceCalcul> =>
  exerciceCalculDepuis(exercice, deps.portefeuilles === undefined ? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT : (await deps.portefeuilles.lire()).parametrage)
