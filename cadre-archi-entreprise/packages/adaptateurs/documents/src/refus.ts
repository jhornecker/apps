import type { ErreurMetier, RaisonImportRefuse } from '@cadre/domaine'

/** Refus d'un document : levé en interne, converti en `Result` à la frontière du lecteur (jamais une exception pour l'appelant). */
export class Refus extends Error {
  constructor(readonly erreur: ErreurMetier) {
    super('refus')
  }
}

export const refuser = (raison: RaisonImportRefuse): never => {
  throw new Refus({ code: 'import_refuse', raison })
}
