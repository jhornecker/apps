import { ok, type Direction, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { ParametrageDirections } from '../ports/parametrage-directions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsDirections = DepsRequete & { directions?: ParametrageDirections | undefined }

export type VueDirections = { readonly directions: readonly Direction[]; readonly erreur: string | null }

/** Directions proposées au champ sponsor (tout rôle) ; fichier invalide : la dernière liste valide ou aucune, et `erreur` (code neutre). */
export const lireDirections =
  (deps: DepsDirections) =>
  async (): Promise<Result<VueDirections, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireDirections')
    if (!acces.ok) return acces
    const etat = await deps.directions?.lire()
    return ok({ directions: etat?.parametrage.directions ?? [], erreur: etat?.erreur ?? null })
  }
