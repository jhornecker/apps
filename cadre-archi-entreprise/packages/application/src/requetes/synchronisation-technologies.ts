import { FREQUENCE_SYNCHRONISATION_JOURS, ok, type EtatSynchronisation, type Result } from '@cadre/domaine'
import type { DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

/** État de la synchronisation endoflife.date (UX-E10-F05) : active ou non, fréquence, dernier passage. Tout rôle reconnu. */
export const lireSynchronisationTechnologies =
  (deps: DepsRequete & DepsCycleDeVie) =>
  async (): Promise<Result<EtatSynchronisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSynchronisationTechnologies')
    if (!acces.ok) return acces
    return ok({
      etat: deps.sourceCycleDeVie?.actif === true ? 'actif' : 'inactif',
      frequenceJours: FREQUENCE_SYNCHRONISATION_JOURS,
      derniere: (await deps.journalSynchronisation?.dernier()) ?? null,
    })
  }
