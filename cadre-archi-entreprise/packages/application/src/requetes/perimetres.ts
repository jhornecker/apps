import { ok, type ParametragePerimetres as Parametrage, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsPerimetres = DepsRequete & { perimetres?: ParametragePerimetres | undefined }

export type VuePerimetres = { readonly utilisateurs: Parametrage['utilisateurs']; readonly erreur: string | null }

/** Les périmètres déclarés du Flash (architecte). Fichier invalide : le dernier valide ou le défaut, et `erreur` (code neutre, jamais le contenu). */
export const lirePerimetres =
  (deps: DepsPerimetres) =>
  async (): Promise<Result<VuePerimetres, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePerimetres')
    if (!acces.ok) return acces
    const etat = await deps.perimetres?.lire()
    return ok({ utilisateurs: etat?.parametrage.utilisateurs ?? [], erreur: etat?.erreur ?? null })
  }
