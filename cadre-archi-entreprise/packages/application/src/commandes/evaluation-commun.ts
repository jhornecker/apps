import { err, ok, type Evaluation, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Socle des commandes de l'évaluation d'architecture (UX-E10-F07) : contrôle d'accès, verrou, figement (LLD N7-7), note d'écriture.

/** Refus d'un geste sur une évaluation validée (LLD N7-7) : seules les créations (NC, ADR) restent permises. */
export const refusSiValidee = (e: Pick<Evaluation, 'statut'>): Result<null, ErreurCommande> =>
  e.statut === 'validee' ? err(validation('statut', 'evaluation_validee')) : ok(null)

/** Refus d'un geste sur le graphe une fois validé (RG-EVA-04). */
export const refusSiGrapheValide = (e: Pick<Evaluation, 'grapheValideLe'>): Result<null, ErreurCommande> =>
  e.grapheValideLe !== null ? err(validation('graphe', 'graphe_valide')) : ok(null)

/**
 * Lit l'évaluation sous le verrou, applique `transformer` (qui rend les champs changés, ou une erreur, ou `null` pour « rien à écrire »),
 * puis l'enregistre avec la note `action`.
 */
export const modifierEvaluation = async (
  deps: DepsEcriture,
  action: Action,
  id: string,
  transformer: (e: Evaluation, par: string, le: string) => Promise<Result<Partial<Evaluation> | null, ErreurCommande>> | Result<Partial<Evaluation> | null, ErreurCommande>,
): Promise<Result<Evaluation, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const par = acces.valeur.id
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'evaluation')
    if (!lu.ok) return lu
    const champs = await transformer(lu.valeur, par, deps.horloge.aujourdhui())
    if (!champs.ok) return champs
    if (champs.valeur === null) return ok(lu.valeur)
    const ecrit = await enregistrer(deps, { ...lu.valeur, ...champs.valeur }, par, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Evaluation) : ecrit
  })
}

/** Applications citées par le graphe : chacune doit exister (aucun lien, mais une référence vérifiée). */
export const applicationsConnues = async (deps: DepsEcriture, graphe: Evaluation['graphe']): Promise<Result<null, ErreurCommande>> => {
  for (const [i, e] of graphe.elements.entries()) {
    if (e.application === null) continue
    const lu = await deps.depot.lire(e.application)
    if (!lu.ok || lu.valeur.type !== 'application') return err(validation(`graphe.elements.${i}.application`, 'objet_introuvable'))
  }
  return ok(null)
}
