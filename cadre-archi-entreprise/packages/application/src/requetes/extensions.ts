import { ok, type Extension, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

/** Extensions actives : le menu et les écrans n'affichent rien d'une extension inactive. Lecture ouverte à tout rôle reconnu. */
export const lireExtensions =
  (deps: DepsRequete) =>
  async (): Promise<Result<{ actives: readonly Extension[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireExtensions')
    if (!acces.ok) return acces
    return ok({ actives: extensionsActives(deps) })
  }
