import { ok, type IniId, type Result, type StatutLot } from '@cadre/domaine'
import type { ResumeLotInitiative } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DepsRequete } from './commun.ts'

export type EntreeListerLots = { initiative?: IniId | undefined; statut?: StatutLot | undefined }

/** Lots d'initiative (index : objets de type `lot`, parent = initiative), triés par ID. Tout rôle reconnu. */
export const listerLots =
  (deps: DepsRequete) =>
  async (entree: EntreeListerLots = {}): Promise<Result<readonly ResumeLotInitiative[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerLots')
    if (!acces.ok) return acces
    return ok(await deps.index.lots({ ...(entree.initiative === undefined ? {} : { initiative: entree.initiative }), ...(entree.statut === undefined ? {} : { statut: entree.statut }) }))
  }
