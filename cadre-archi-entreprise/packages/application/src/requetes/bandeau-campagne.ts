import { err, ExerciceId, ok, type ClicheId, type Result, type SyntheseCampagne } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { chargerCampagne, sortieCampagne, type DepsCampagne } from './campagne.ts'
import { modificationsDepuisDernierSnapshot, type DepsSnapshots } from './snapshots.ts'

// Bandeau de la campagne (UX-E04-F08) : la synthèse commune à toutes les vues, et l'état d'édition (compteur, dernier snapshot, droit de prendre un snapshot).

export type BandeauCampagne = {
  readonly synthese: SyntheseCampagne
  readonly edition: { readonly modifications: number; readonly dernierSnapshot: { readonly id: ClicheId; readonly nom: string } | null; readonly peutPrendre: boolean }
  readonly statut: 'ouvert' | 'clos'
}

const Entree = z.strictObject({ exercice: ExerciceId })

/** Synthèse de la campagne (RG-CAD-01 à 06), compteur de modifications depuis le dernier snapshot, droit de prendre un snapshot. Tout rôle reconnu peut lire. */
export const lireBandeauCampagne =
  (deps: DepsCampagne & DepsSnapshots) =>
  async (entree: { exercice: string }): Promise<Result<BandeauCampagne, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBandeauCampagne', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const charge = await chargerCampagne(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, campagne } = charge.valeur
    const { dernier, modifications } = await modificationsDepuisDernierSnapshot(deps, exercice)
    const statut = exercice.statut === 'clos' ? 'clos' : 'ouvert'
    return ok({
      synthese: sortieCampagne(campagne, deps),
      edition: {
        modifications: modifications.length,
        dernierSnapshot: dernier === null ? null : { id: dernier.id, nom: dernier.motif },
        peutPrendre: statut === 'ouvert' && acces.valeur.roles.some((role) => PERMISSIONS.prendreSnapshot.includes(role)),
      },
      statut,
    })
  }
