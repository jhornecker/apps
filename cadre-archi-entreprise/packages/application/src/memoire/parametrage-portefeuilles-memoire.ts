import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles } from '@cadre/domaine'
import type { EtatParametragePortefeuilles, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'

/** Paramétrage en mémoire, pour les tests : `definir` change le paramétrage « à chaud ». */
export class ParametragePortefeuillesMemoire implements LecteurParametragePortefeuilles {
  #etat: EtatParametragePortefeuilles

  constructor(parametrage?: unknown) {
    this.#etat = parametrage === undefined
      ? { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' }
      : { parametrage: ParametragePortefeuilles.parse(parametrage), erreur: null, source: 'fichier' }
  }

  definir(parametrage: unknown): void {
    this.#etat = { parametrage: ParametragePortefeuilles.parse(parametrage), erreur: null, source: 'fichier' }
  }

  /** Simule un fichier invalide : le dernier paramétrage valide reste servi. */
  invalider(erreur: string): void {
    this.#etat = { ...this.#etat, erreur }
  }

  async lire(): Promise<EtatParametragePortefeuilles> {
    return this.#etat
  }
}
