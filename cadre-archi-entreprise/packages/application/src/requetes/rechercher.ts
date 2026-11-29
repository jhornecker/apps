import { err, ok, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export const RESULTATS_MAX = 50

/** Recherche plein texte (titre, corps, ID) ; entrée bornée, résultats plafonnés. */
export const rechercher =
  (deps: DepsRequete) =>
  async (entree: { texte: string }): Promise<Result<readonly ResumeObjet[], ErreurCommande>> => {
    const acces = autoriser(deps, 'rechercher')
    if (!acces.ok) return acces
    const texte = entree.texte.trim()
    if (texte.length < 2 || texte.length > 200) return err(validation('texte', 'longueur_invalide'))
    return ok((await deps.index.rechercher(texte)).slice(0, RESULTATS_MAX))
  }
