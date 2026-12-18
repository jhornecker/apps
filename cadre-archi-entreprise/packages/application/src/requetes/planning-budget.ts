import { err, ok, vuePlanningBudget, type IniId, type Result, type VuePlanningBudget } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { exerciceDuJour } from './budget-initiative.ts'
import { dureeMaxCourante, type DepsPlanning } from './planning.ts'

/**
 * Onglets Planning et Budget de la fiche, lot par lot (UX-E40, RG-LOT-02, RG-BUD-01 à 04) : période, lots, build, run, ligne d'état et répartition par trimestre,
 * calculés par le serveur. Le budget demande l'extension Budget (refus `extension_inactive`).
 */
export const lirePlanningBudgetInitiative =
  (deps: DepsRequete & DepsPlanning) =>
  async (entree: { id: IniId }): Promise<Result<VuePlanningBudget & { readonly dureeMaxTrimestres: number }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePlanningBudgetInitiative', entree.id)
    if (!acces.ok) return acces
    const actif = exigerBudget(deps)
    if (!actif.ok) return actif
    const i = await deps.index.lire(entree.id)
    if (i?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const exercice = budgetActif(deps) ? exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui()) : undefined
    const max = await dureeMaxCourante(deps)
    return ok({ ...vuePlanningBudget(i, exercice?.accompagnementExternePct ?? 0, max), dureeMaxTrimestres: max })
  }
