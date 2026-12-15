import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles, type SurchargeTjm, type TjmGlobal } from '@cadre/domaine'
import type { EcrivainEquipes, EcrivainParametragePortefeuilles, DemandeTjm, EcrivainTjm, NouvelleEquipe, EtatParametragePortefeuilles, LecteurParametragePortefeuilles, NouveauPortefeuille } from '../ports/parametrage-portefeuilles.ts'

const fusion = (propre: { tjmInterne: number | null; tjmExterne: number | null }, d: DemandeTjm): SurchargeTjm => ({
  interne: d.interne === undefined ? propre.tjmInterne : d.interne,
  externe: d.externe === undefined ? propre.tjmExterne : d.externe,
})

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

  async definirTjmGlobal(tjm: { interne?: number | undefined; externe?: number | null | undefined }): Promise<TjmGlobal> {
    const courant = this.#etat.parametrage
    const nouveau = { interne: tjm.interne ?? courant.tjm.interne, externe: tjm.externe === undefined ? courant.tjm.externe : tjm.externe }
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, tjm: nouveau }), erreur: null, source: 'fichier' }
    return this.#etat.parametrage.tjm
  }

  async definirTjmPortefeuille(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null> {
    const courant = this.#etat.parametrage
    const cible = courant.portefeuilles.find((x) => x.code === code)
    if (cible === undefined) return null
    const nouveau = fusion(cible, tjm)
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, portefeuilles: courant.portefeuilles.map((x) => (x.code === code ? { ...x, tjmInterne: nouveau.interne, tjmExterne: nouveau.externe } : x)) }), erreur: null, source: 'fichier' }
    return nouveau
  }

  async definirTjmEquipe(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null> {
    const courant = this.#etat.parametrage
    const cible = courant.equipes.find((x) => x.code === code)
    if (cible === undefined) return null
    const nouveau = fusion(cible, tjm)
    this.#etat = { parametrage: ParametragePortefeuilles.parse({ ...courant, equipes: courant.equipes.map((x) => (x.code === code ? { ...x, tjmInterne: nouveau.interne, tjmExterne: nouveau.externe } : x)) }), erreur: null, source: 'fichier' }
    return nouveau
  }

  /** Simule un fichier invalide : le dernier paramétrage valide reste servi. */
  invalider(erreur: string): void {
    this.#etat = { ...this.#etat, erreur }
  }

  async lire(): Promise<EtatParametragePortefeuilles> {
    return this.#etat
  }
}
