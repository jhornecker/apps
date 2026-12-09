import { catalogueTechnologies, ok, type CatalogueTechnologies, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Catalogue des technologies (UX-E10-F04, RG-TEC-10) : une ligne par technologie et version, compteurs, alerte. Tout rôle reconnu ; index seulement. */
export const lireCatalogueTechnologies =
  (deps: DepsRequete) =>
  async (): Promise<Result<CatalogueTechnologies, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCatalogueTechnologies')
    if (!acces.ok) return acces
    const [technologies, applications] = await Promise.all([tous(deps.index, 'technologie'), tous(deps.index, 'application')])
    return ok(catalogueTechnologies(technologies, applications, deps.horloge.aujourdhui()))
  }
