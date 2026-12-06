import { MAX_MODIFICATIONS_SEUILS, ParametrageNotation, SEUILS_NOTATION_PAR_DEFAUT, type EtatSeuilsNotation, type ModificationSeuils, type SeuilsNotation } from '@cadre/domaine'
import type { ParametrageNotationPort } from '../ports/parametrage-notation.ts'

/** Seuils de notation en mémoire, pour les tests : `definir` simule un fichier (validé comme lui). */
export class ParametrageNotationMemoire implements ParametrageNotationPort {
  #etat: EtatSeuilsNotation = { seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: null, modifications: [] }

  definir(contenu: unknown): void {
    const lu = ParametrageNotation.parse(contenu)
    this.#etat = { seuils: lu.seuils, source: 'fichier', erreur: null, modifications: lu.modifications }
  }

  async lire(): Promise<EtatSeuilsNotation> {
    return this.#etat
  }

  async ecrire(seuils: SeuilsNotation, trace: Omit<ModificationSeuils, 'seuils'>): Promise<void> {
    this.#etat = { seuils, source: 'fichier', erreur: null, modifications: [{ ...trace, seuils }, ...this.#etat.modifications].slice(0, MAX_MODIFICATIONS_SEUILS) }
  }
}
