import { Direction, err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsDirections, VueDirections } from '../requetes/directions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

export const EntreeDefinirDirections = z.strictObject({ directions: z.array(Direction).max(60) })
export type EntreeDefinirDirections = z.input<typeof EntreeDefinirDirections>

/** Remplace la liste des directions (administrateur) : sponsor reste un texte, une valeur hors liste est acceptée et signalée à la lecture (RG-PB-08). */
export const definirDirections =
  (deps: DepsDirections) =>
  async (entree: EntreeDefinirDirections): Promise<Result<VueDirections, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirDirections')
    if (!acces.ok) return acces
    const lu = EntreeDefinirDirections.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    if (deps.directions === undefined) return err(validation('directions', 'parametrage_indisponible'))
    const ecrit = await deps.directions.ecrire(lu.data.directions)
    if (!ecrit.ok) return err(validation(ecrit.erreur.code === 'validation' ? ecrit.erreur.chemin : '', ecrit.erreur.code === 'validation' ? ecrit.erreur.detail : 'invalide'))
    return ok({ directions: ecrit.valeur.directions, erreur: null })
  }
