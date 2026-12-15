import { contexteMontants, controlerEtalement, err, etalementAEcrire, etalementFige, ExerciceId, IniId, MontantSaisi, montantsInitiative, ok, type ContexteMontants, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { modifierInitiative, invalide } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Étaler (UX-E04-F06, RG-ETA-01 à 04) : financer moins sur l'exercice, sans toucher au coût ; le reste part en report. Une seule écriture : `etalement`.

const Empreinte = z.string().min(1).max(64).optional()
const Entree = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: ExerciceId, build: MontantSaisi.nullable() })
export type EntreeDefinirEtalement = Omit<z.input<typeof Entree>, 'id'> & { id: IniId }

/** Contexte de calcul d'un geste d'arbitrage : l'exercice doit exister et être ouvert, l'initiative dans la campagne et retenue (sinon `etat_incompatible`). */
export const contexteDuGeste = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId): Promise<Result<ContexteMontants, ErreurCommande>> => {
  const lu = await lireExerciceIndex(deps, exercice)
  if (!lu.ok) return lu
  if (lu.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
  const ctx = contexteMontants(await exerciceCalcul(deps, lu.valeur), i.portefeuille, i.equipe)
  const m = montantsInitiative(i, ctx)
  if (!m.dansLaCampagne || m.statutBudget === 'non_retenue') return err({ code: 'etat_incompatible', id: i.id, statut: m.statutBudget ?? 'hors_campagne' })
  return ok(ctx)
}

/** Transformation de `definirEtalement` : refus de RG-ETA-03 en `validation('build', <refus>)`, sinon l'étalement de RG-ETA-04. */
export const appliquerEtalement = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId, build: number | null): Promise<Result<Initiative, ErreurCommande>> => {
  const ctx = await contexteDuGeste(deps, i, exercice)
  if (!ctx.ok) return ctx
  // RG-PAS-06 : un étalement posé sur un exercice antérieur est figé (il façonne ce qui a été financé) ; seul l'ajustement le laisse en place.
  if (etalementFige(i.etalement, exercice)) return err(validation('build', 'etalement_anterieur'))
  // F14 (V14-11) : le reste à faire revu fixe la forme du reste ; on ne l'étale plus.
  if (i.resteAFaire !== null) return err(validation('build', 'reste_a_faire_revu'))
  if (build !== null) {
    const refus = controlerEtalement(i, ctx.valeur, build)
    if (refus !== null) return err(validation('build', refus))
  }
  return ok({ ...i, etalement: etalementAEcrire(i, ctx.valeur, build) })
}

/** Étale ou rétablit le nominal (`build` nul) : architecte et décideur. Rend l'initiative écrite, comme les autres commandes de l'extension. */
export const definirEtalement =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirEtalement): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = Entree.safeParse(entree)
    return modifierInitiative(deps, 'definirEtalement', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false }, (i) =>
      lu.success ? appliquerEtalement(deps, i, lu.data.exercice, lu.data.build) : err(invalide(lu.error)),
    )
  }
