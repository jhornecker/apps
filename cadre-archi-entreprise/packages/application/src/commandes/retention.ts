import { contexteMontants, err, ExerciceId, IniId, montantsInitiative, ok, Priorite, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { autoriser } from '../securite/autoriser.ts'
import { exerciceModifiable, invalide, modifierInitiative } from './budget-initiative.ts'
import type { DepsEcriture, ErreurCommande } from './commun.ts'
import { appliquerPriorite } from './priorite.ts'

// Remettre une initiative non retenue dans la campagne (UX-E04-F05 V5-14, F07 V7-9), avec ou sans priorité : **une seule écriture**, donc une seule version
// d'historique et rien à moitié fait si la priorité est refusée (le statut budget et la priorité ne se posent jamais l'un sans l'autre).

const Empreinte = z.string().min(1).max(64).optional()
const Entree = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: ExerciceId, priorite: Priorite.optional() })
export type EntreeRetenirInitiative = Omit<z.input<typeof Entree>, 'id'> & { id: IniId }

/** Transformation de `retenirInitiative` : exercice ouvert, initiative non retenue (un reliquat engagé ne l'est jamais), statut budget `entrant_roadmap`, puis la priorité si elle est choisie. */
const retenir = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId, priorite: Priorite | undefined): Promise<Result<Initiative, ErreurCommande>> => {
  const ouvert = await exerciceModifiable(deps, exercice)
  if (!ouvert.ok) return ouvert
  const lu = await lireExerciceIndex(deps, exercice)
  if (!lu.ok) return lu
  const m = montantsInitiative(i, contexteMontants(lu.valeur, i.portefeuille))
  if (!m.dansLaCampagne || m.statutBudget !== 'non_retenue') return err({ code: 'etat_incompatible', id: i.id, statut: m.statutBudget ?? 'hors_campagne' })
  const retenue: Initiative = { ...i, statutBudget: 'entrant_roadmap' }
  return priorite === undefined ? ok(retenue) : appliquerPriorite(retenue, priorite)
}

/**
 * Retient une initiative non retenue : statut budget `entrant_roadmap` et, si elle est donnée, la priorité choisie. Le statut est un arbitrage (architecte et décideur) ;
 * avec une priorité, l'appelant doit aussi pouvoir la fixer (`definirPriorite` : architecte, porteur de l'initiative), sans quoi rien n'est écrit. Une P1 classée ne
 * change pas de priorité ici (`priorite_par_decision`) : on la retient sans priorité.
 */
export const retenirInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetenirInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = Entree.safeParse(entree)
    if (lu.success && lu.data.priorite !== undefined) {
      const droit = autoriser(deps, 'definirPriorite', entree.id)
      if (!droit.ok) return droit
    }
    return modifierInitiative(deps, 'retenirInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false }, (i) => {
      if (!lu.success) return err(invalide(lu.error))
      return retenir(deps, i, lu.data.exercice, lu.data.priorite)
    })
  }
