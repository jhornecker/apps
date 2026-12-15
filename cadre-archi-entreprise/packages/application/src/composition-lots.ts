import { err } from '@cadre/domaine'
import { validation } from './commandes/commun.ts'
import * as lotsEcriture from './lots-ecriture/moteur.ts'
import type { TraceSaisie } from './chat/modification/trace.ts'
import type { DepsApplication } from './deps-application.ts'
import { composerFicheInitiative } from './composition-fiche-initiative.ts'

type CasTraces = (trace: TraceSaisie) => unknown

/** Lots d'écriture (UX-E14) : sans dépôt de lots (maquette, MCP lecture seule), chaque commande répond « fonction inactive ». */
export const composerLots = (deps: DepsApplication, casTraces: CasTraces) => {
  const lots = deps.lots
  const lotsDeps = lots === undefined ? undefined : { ...deps, lots, casTraces: (trace: TraceSaisie) => casTraces(trace) as unknown as lotsEcriture.CasLot }
  const lot = <A extends unknown[], R>(f: (d: lotsEcriture.DepsLots) => (...a: A) => Promise<R>) =>
    (...a: A) => lotsDeps === undefined ? Promise.resolve(err(validation('lots', 'fonction_inactive'))) : f(lotsDeps)(...a)
  return {
    creerLot: lot(lotsEcriture.creerLot),
    lireLot: lot(lotsEcriture.lireLot),
    listerLotsEcriture: lot(lotsEcriture.listerLotsEcriture),
    demanderValidationLot: lot(lotsEcriture.demanderValidation),
    validerLot: lot(lotsEcriture.validerLot),
    refuserLot: lot(lotsEcriture.refuserLot),
    appliquerLot: lot(lotsEcriture.appliquerLot),
    // Calendrier de l'initiative (UX-E20-F06) : rangé ici faute de toucher `composition.ts`, réservé à la refonte d'API.
    ...composerFicheInitiative(deps),
  }
}
