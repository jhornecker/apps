import { err, ok, transversesEnPlusPct, vuePlanningBudget, type ContexteCharge, type Exercice, type Initiative, type IniId, type Result, type VuePlanningBudget } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { exerciceDuJour } from './budget-initiative.ts'
import { dureeMaxCourante, type DepsPlanning } from './planning.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import { joursTrimestreDe } from './charge-initiative.ts'

/**
 * Onglets Planning et Budget de la fiche, lot par lot (UX-E40, RG-LOT-02, RG-BUD-01 à 04) : période, lots, build, run, ligne d'état et répartition par trimestre,
 * calculés par le serveur. Le budget demande l'extension Budget (refus `extension_inactive`).
 */
export const lirePlanningBudgetInitiative =
  (deps: DepsRequete & DepsPlanning) =>
  async (entree: { id: IniId }): Promise<Result<VuePlanningBudget & { readonly dureeMaxTrimestres: number; readonly tjmFigeLe: string | null }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePlanningBudgetInitiative', entree.id)
    if (!acces.ok) return acces
    const actif = exigerBudget(deps)
    if (!actif.ok) return actif
    const i = await deps.index.lire(entree.id)
    if (i?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    return ok(await vuePlanningBudgetDe(deps, i))
  }

/** Vue Planning et Budget d'une initiative (éventuellement modifiée en mémoire, pour simuler un ajustement) : même calcul que la lecture, partagé avec « Je dépasse ». */
export const vuePlanningBudgetDe = async (deps: DepsRequete & DepsPlanning, i: Initiative): Promise<VuePlanningBudget & { readonly dureeMaxTrimestres: number; readonly tjmFigeLe: string | null }> => {
  const exercice = budgetActif(deps) ? exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui()) : undefined
  const max = await dureeMaxCourante(deps)
  const contexte = await contexteChargeDe(deps, i, exercice)
  // Exercice clos : le TJ de l'époque (figé à la clôture) sert au calcul et son jour est rappelé ; exercice ouvert : jamais de photo, le TJ en vigueur.
  const transversesPct = exercice === undefined ? 0 : transversesEnPlusPct(i, { transverses: exercice.transverses.filter((f) => f.active) })
  return { ...vuePlanningBudget(i, exercice?.accompagnementExternePct ?? 0, max, contexte, transversesPct), dureeMaxTrimestres: max, tjmFigeLe: exercice?.tjmFige?.le ?? null }
}

/** RG-CHG-01 : contexte de la charge indicative au TJ en vigueur (équipe, portefeuille, global) ; le budget reste maître, aucune affectation n'est stockée. */
export const contexteChargeDe = async (deps: DepsRequete, i: Initiative, exercice?: Exercice | undefined): Promise<ContexteCharge | undefined> => {
  const e = exercice ?? (budgetActif(deps) ? exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui()) : undefined)
  if (e === undefined) return undefined
  const calcul = await exerciceCalcul(deps, e)
  return { tjm: calcul.tjm, joursTrimestre: joursTrimestreDe(calcul), portefeuille: i.portefeuille, equipeInitiative: i.equipe }
}
