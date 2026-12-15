import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles, type SurchargeTjm, type TjmGlobal } from '@cadre/domaine'
import type { EcrivainEquipes, EcrivainParametragePortefeuilles, EcrivainTjm, NouvelleEquipe, EtatParametragePortefeuilles, LecteurParametragePortefeuilles, NouveauPortefeuille } from '../ports/parametrage-portefeuilles.ts'

/** Paramétrage en mémoire, pour les tests : `definir` change le paramétrage « à chaud ». */
export class ParametragePortefeuillesMemoire implements LecteurParametragePortefeuilles, EcrivainParametragePortefeuilles, EcrivainEquipes, EcrivainTjm {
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

  async remplacer(portefeuille: NouveauPortefeuille): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (!courant.portefeuilles.some((x) => x.code === portefeuille.code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, portefeuilles: courant.portefeuilles.map((x) => (x.code === portefeuille.code ? { ...x, ...portefeuille } : x)) }), erreur: null, source: 'fichier' }
    return true
  }

  async ajouterEquipe(equipe: NouvelleEquipe): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (courant.equipes.some((x) => x.code === equipe.code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, equipes: [...courant.equipes, equipe] }), erreur: null, source: 'fichier' }
    return true
  }

  async remplacerEquipe(equipe: NouvelleEquipe): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (!courant.equipes.some((x) => x.code === equipe.code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, equipes: courant.equipes.map((x) => (x.code === equipe.code ? { ...equipe, tjmInterne: x.tjmInterne, tjmExterne: x.tjmExterne } : x)) }), erreur: null, source: 'fichier' }
    return true
  }

  async definirTjmGlobal(tjm: TjmGlobal): Promise<void> {
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...this.#etat.parametrage, tjm }), erreur: null, source: 'fichier' }
  }

  async definirTjmPortefeuille(code: string, tjm: SurchargeTjm): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (!courant.portefeuilles.some((x) => x.code === code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, portefeuilles: courant.portefeuilles.map((x) => (x.code === code ? { ...x, tjmInterne: tjm.interne, tjmExterne: tjm.externe } : x)) }), erreur: null, source: 'fichier' }
    return true
  }

  async definirTjmEquipe(code: string, tjm: SurchargeTjm): Promise<boolean> {
    const courant = this.#etat.parametrage
    if (!courant.equipes.some((x) => x.code === code)) return false
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, equipes: courant.equipes.map((x) => (x.code === code ? { ...x, tjmInterne: tjm.interne, tjmExterne: tjm.externe } : x)) }), erreur: null, source: 'fichier' }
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
