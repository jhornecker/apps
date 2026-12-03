import { baseDe, err, ok, parametresDe, type BrouillonRoadmap, type ParametresVueRoadmap, type Result, type SelectionPortefeuille } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { calculerRoadmap, depotCompositions, type DepsCompositions } from './compositions.ts'

/**
 * Sélection (un choix par portefeuille) que désignent des paramètres de vue (UX-E03-F07) : celle de la composition enregistrée, ou la
 * leur. `undefined` : la composition par défaut. Composition inconnue : `objet_introuvable`. Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const selectionDeParametres = async (deps: DepsCompositions, p: ParametresVueRoadmap): Promise<Result<readonly SelectionPortefeuille[] | undefined, ErreurCommande>> => {
  if (p.composition !== null) {
    const depot = depotCompositions(deps)
    if (!depot.ok) return depot
    const c = await depot.valeur.lire(p.composition)
    return c === undefined ? err({ code: 'objet_introuvable', id: p.composition }) : ok(c.selection)
  }
  return ok(p.selection.length === 0 ? undefined : p.selection)
}

/** Les sélections d'un brouillon : celle de sa base (figée, sert de comparaison) et celle de ses paramètres courants (sur laquelle portent les gestes). */
export const selectionsDuBrouillon = async (deps: DepsCompositions, b: BrouillonRoadmap): Promise<Result<{ readonly base: readonly SelectionPortefeuille[] | undefined; readonly courante: readonly SelectionPortefeuille[] | undefined }, ErreurCommande>> => {
  const base = await selectionDeParametres(deps, baseDe(b))
  if (!base.ok) return base
  const courante = await selectionDeParametres(deps, parametresDe(b))
  if (!courante.ok) return courante
  return ok({ base: base.valeur, courante: courante.valeur })
}

/** Paramètres de vue valides : une composition enregistrée et une sélection explicite s'excluent. */
export const parametresCoherents = (p: ParametresVueRoadmap): Result<ParametresVueRoadmap, ErreurCommande> =>
  p.composition !== null && p.selection.length > 0 ? err(validation('composition', 'selection_ou_composition')) : ok(p)

/** Fige la composition affichée : sans composition ni sélection explicite, la sélection du moment (élus, sinon dates souhaitées). */
export const figerSelection = async (deps: DepsCompositions, p: ParametresVueRoadmap): Promise<Result<ParametresVueRoadmap, ErreurCommande>> => {
  if (p.composition !== null || p.selection.length > 0) return ok(p)
  const roadmap = await calculerRoadmap(deps, {})
  if (!roadmap.ok) return roadmap
  return ok({ ...p, selection: roadmap.valeur.vue.portefeuilles.map((v) => ({ portefeuille: v.portefeuille, choix: v.source.type === 'scenario' ? v.source.id : ('souhaite' as const) })) })
}
