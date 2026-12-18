import { DateIso, FREQUENCE_SYNCHRONISATION_JOURS, ok, passageAbouti, type EtatSynchronisation, type Result } from '@cadre/domaine'
import { reglageSynchronisation, type DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import type { DepsSeuilsNotation } from './notation.ts'

/**
 * État de la synchronisation endoflife.date (UX-E10-F05, LLD N5-1) : état effectif (déploiement **et** réglage), verrou de déploiement,
 * réglage de l'outil, fréquence, dernier passage, journal illisible. Tout rôle reconnu.
 */
export const lireSynchronisationTechnologies =
  (deps: DepsRequete & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (): Promise<Result<EtatSynchronisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSynchronisationTechnologies')
    if (!acces.ok) return acces
    const verrouille = deps.sourceCycleDeVie?.actif !== true
    const reglage = await reglageSynchronisation(deps)
    const journal = (await deps.journalSynchronisation?.lire()) ?? { dernier: null, erreur: null }
    return ok({
      etat: !verrouille && reglage ? 'actif' : 'inactif',
      verrouille,
      reglage,
      frequenceJours: FREQUENCE_SYNCHRONISATION_JOURS,
      derniere: journal.dernier,
      aJourLe: journal.dernier !== null && passageAbouti(journal.dernier) ? DateIso.parse(journal.dernier.le.slice(0, 10)) : null,
      erreur: journal.erreur,
    })
  }
