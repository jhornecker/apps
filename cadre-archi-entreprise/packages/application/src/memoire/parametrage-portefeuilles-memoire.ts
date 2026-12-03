import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles } from '@cadre/domaine'
import type { EcrivainParametragePortefeuilles, EtatParametragePortefeuilles, LecteurParametragePortefeuilles, NouveauPortefeuille, ParametrageBudgetEcrit } from '../ports/parametrage-portefeuilles.ts'

/** Paramétrage en mémoire, pour les tests : `definir` change le paramétrage « à chaud ». */
export class ParametragePortefeuillesMemoire implements LecteurParametragePortefeuilles, EcrivainParametragePortefeuilles {
  #etat: EtatParametragePortefeuilles

  constructor(parametrage?: unknown) {
    this.#etat = parametrage === undefined
      ? { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' }
      : { parametrage: ParametragePortefeuilles.parse(parametrage), erreur: null, source: 'fichier' }
  }

  definir(parametrage: unknown): void {
    this.#etat = { parametrage: ParametragePortefeuilles.parse(parametrage), erreur: null, source: 'fichier' }
  }

  async ajouter(portefeuille: NouveauPortefeuille): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (courant.portefeuilles.some((x) => x.code === portefeuille.code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, portefeuilles: [...courant.portefeuilles, portefeuille] }), erreur: null, source: 'fichier' }
    return true
  }

  async definirBudget(ecrit: ParametrageBudgetEcrit): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (ecrit.portefeuilles.some((e) => !courant.portefeuilles.some((x) => x.code === e.code))) return false
    const portefeuilles = courant.portefeuilles.map((x) => {
      const e = ecrit.portefeuilles.find((y) => y.code === x.code)
      return e === undefined ? x : { ...x, coutJourSquad: e.coutJourSquad, enveloppes: e.enveloppes }
    })
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, budget: ecrit.budget, portefeuilles }), erreur: null, source: 'fichier' }
    return true
  }

  /** Simule un fichier invalide : le dernier paramétrage valide reste servi. */
  invalider(erreur: string): void {
    this.#etat = { ...this.#etat, erreur }
  }

  async lire(): Promise<EtatParametragePortefeuilles> {
    return this.#etat
  }
}
