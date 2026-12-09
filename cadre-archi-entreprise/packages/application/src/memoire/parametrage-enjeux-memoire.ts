import { PARAMETRAGE_ENJEUX_PAR_DEFAUT, ParametrageEnjeux } from '@cadre/domaine'
import type { EtatParametrageEnjeux, LecteurParametrageEnjeux } from '../ports/parametrage-enjeux.ts'

/** Paramétrage des enjeux en mémoire, pour les tests. */
export class ParametrageEnjeuxMemoire implements LecteurParametrageEnjeux {
  #etat: EtatParametrageEnjeux

  constructor(parametrage?: unknown) {
    this.#etat = parametrage === undefined
      ? { parametrage: PARAMETRAGE_ENJEUX_PAR_DEFAUT, erreur: null, source: 'defaut' }
      : { parametrage: ParametrageEnjeux.parse(parametrage), erreur: null, source: 'fichier' }
  }

  async lire(): Promise<EtatParametrageEnjeux> {
    return this.#etat
  }
}
