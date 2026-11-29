import { ok, TYPES_OBJET, type ErreurMetier, type Objet } from '@cadre/domaine'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Index } from '../ports/index-objets.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { UseCase } from '../usecase.ts'

/** Commande `Reindexer` : reconstruit tout l'index depuis le référentiel de fichiers. Réservée à l'architecte. */
export const reindexer =
  (deps: { depot: DepotObjets; index: Index } & DepsSecurite): UseCase<void, { objets: number }, ErreurMetier> =>
  async () => {
    const acces = autoriser(deps, 'reindexer')
    if (!acces.ok) return acces
    const objets: Objet[] = []
    for (const type of TYPES_OBJET) objets.push(...(await deps.depot.lister(type)))
    await deps.index.reconstruire(objets)
    return ok({ objets: objets.length })
  }
