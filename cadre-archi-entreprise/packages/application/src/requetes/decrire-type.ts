import { err, ok, TypeSaisie, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { decrireModele, visibiliteModele, type DescriptionTypeModele } from '../chat/modele/decrire-modele.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

/**
 * UX-E18-F09 : `decrire_type` de l'assistant devient une lecture de l'API (`GET /catalogue/types/:type`).
 * Champs modifiables et de création d'un type, en libellés métier ; aucune donnée d'objet. Lecture ouverte à tout rôle reconnu.
 */
export const decrireTypeSaisie =
  (deps: DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }) =>
  async (entree: { type: string }): Promise<Result<DescriptionTypeModele, ErreurCommande>> => {
    const acces = autoriser(deps, 'decrireTypeSaisie')
    if (!acces.ok) return acces
    const lu = TypeSaisie.safeParse(entree.type)
    if (!lu.success) return err(validation('type', 'type_hors_saisie'))
    const d = await decrireModele({ ...deps, visibilite: visibiliteModele(deps, acces.valeur) }, { niveau: 'type', type: lu.data })
    const description = d.types[0]
    return description === undefined ? err(validation('type', 'type_hors_saisie')) : ok(description)
  }
