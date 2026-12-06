import {
  err,
  fusionnerSeuils,
  MAX_MODIFICATIONS_SEUILS,
  ParametrageNotation,
  SEUILS_NOTATION_PAR_DEFAUT,
  type EtatSeuilsNotation,
  type ErreurMetier,
  type ModificationSeuils,
  type Result,
  type SeuilsNotation,
} from '@cadre/domaine'
import type { ParametrageNotationPort } from '../ports/parametrage-notation.ts'

/** Seuils de notation en mémoire, pour les tests : `definir` simule un fichier (validé comme lui), `rendreInvalide` un fichier invalide. */
export class ParametrageNotationMemoire implements ParametrageNotationPort {
  #etat: EtatSeuilsNotation = { seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: null, modifications: [] }

  definir(contenu: unknown): void {
    const lu = ParametrageNotation.parse(contenu)
    this.#etat = { seuils: lu.seuils, source: 'fichier', erreur: null, modifications: lu.modifications }
  }

  rendreInvalide(erreur = 'yaml_invalide'): void {
    this.#etat = { seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur, modifications: [] }
  }

  async lire(): Promise<EtatSeuilsNotation> {
    return this.#etat
  }

  async ecrire(saisie: unknown, trace: Omit<ModificationSeuils, 'seuils'>): Promise<Result<SeuilsNotation, ErreurMetier>> {
    if (this.#etat.erreur !== null) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
    const seuils = fusionnerSeuils(this.#etat.seuils, saisie)
    if (!seuils.ok) return seuils
    this.#etat = { seuils: seuils.valeur, source: 'fichier', erreur: null, modifications: [{ ...trace, seuils: seuils.valeur }, ...this.#etat.modifications].slice(0, MAX_MODIFICATIONS_SEUILS) }
    return seuils
  }
}
