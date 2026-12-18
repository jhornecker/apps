import { DUREE_MAX_ABSOLUE, err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsPlanning, VuePlanning } from '../requetes/planning.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

export const EntreeDefinirPlanning = z.strictObject({ dureeMaxTrimestres: z.number().int().min(1).max(DUREE_MAX_ABSOLUE) })
export type EntreeDefinirPlanning = z.input<typeof EntreeDefinirPlanning>

/** Règle la durée maximale d'un lot et d'une initiative (administrateur, 8 par défaut, 40 au plus). Baisser la borne ne touche aucune donnée existante. */
export const definirPlanning =
  (deps: DepsPlanning) =>
  async (entree: EntreeDefinirPlanning): Promise<Result<VuePlanning, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirPlanning')
    if (!acces.ok) return acces
    const lu = EntreeDefinirPlanning.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    if (deps.planning === undefined) return err(validation('planning', 'parametrage_indisponible'))
    const ecrit = await deps.planning.ecrire({ duree_max_trimestres: lu.data.dureeMaxTrimestres })
    if (!ecrit.ok) return err(validation(ecrit.erreur.code === 'validation' ? ecrit.erreur.chemin : '', ecrit.erreur.code === 'validation' ? ecrit.erreur.detail : 'invalide'))
    return ok({ dureeMaxTrimestres: ecrit.valeur.duree_max_trimestres, erreur: null })
  }
