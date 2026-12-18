import { dureeMaxDeSaisie, err, ok, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ParametragePlanning } from '../ports/parametrage-planning.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsPlanning = DepsRequete & { planning?: ParametragePlanning | undefined }

export type VuePlanning = { readonly dureeMaxTrimestres: number; readonly erreur: string | null }

/** Borne de durée courante (lot et initiative), servie aux formulaires : celle du fichier, à défaut 8. Fichier invalide : la dernière valide et `erreur` (code neutre). */
export const lirePlanning =
  (deps: DepsPlanning) =>
  async (): Promise<Result<VuePlanning, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePlanning')
    if (!acces.ok) return acces
    const etat = await deps.planning?.lire()
    return ok({ dureeMaxTrimestres: dureeMaxDeSaisie(etat?.parametrage), erreur: etat?.erreur ?? null })
  }

/** Borne de durée courante pour les commandes (8 sans paramétrage branché). */
export const dureeMaxCourante = async (deps: { readonly planning?: ParametragePlanning | undefined }): Promise<number> => dureeMaxDeSaisie((await deps.planning?.lire())?.parametrage)

/** RG-LOT-04 : refuse la durée d'un lot au-delà de la borne (`duree_lot_max`, avec la borne). `null` : pas de durée saisie, rien à vérifier. */
export const verifierDureeLot = async (deps: { readonly planning?: ParametragePlanning | undefined }, duree: number | null): Promise<Result<true, ErreurCommande>> => {
  if (duree === null) return ok(true)
  const max = await dureeMaxCourante(deps)
  return duree > max ? err(validation('dureeTrimestres', `duree_lot_max:${String(max)}`)) : ok(true)
}
