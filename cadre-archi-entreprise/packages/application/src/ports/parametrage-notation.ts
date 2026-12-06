import type { EtatSeuilsNotation, ErreurMetier, ModificationSeuils, Result, SeuilsNotation } from '@cadre/domaine'

/**
 * Seuils de la notation (UX-E10, EPIC Q12) rangés dans `parametrage/notation.yaml`. `lire` ne lève jamais pour un contenu invalide
 * ni pour un fichier illisible : fichier absent ou seuil manquant → défaut ; fichier invalide ou illisible → défauts et `erreur`
 * (code et chemin, jamais le contenu).
 */
export interface ParametrageNotationPort {
  lire(): Promise<EtatSeuilsNotation>
  /**
   * Fusionne la saisie partielle sur les seuils courants (`fusionnerSeuils`) **dans la file d'écriture**, pour qu'aucune mise à jour
   * concurrente ne se perde, écrit les seuils et ajoute la modification en tête de la trace (bornée). Refus en `Result` : saisie
   * invalide (erreur de `fusionnerSeuils`) ou fichier existant invalide (`yaml_invalide`, jamais écrasé).
   */
  ecrire(saisie: unknown, trace: Omit<ModificationSeuils, 'seuils'>): Promise<Result<SeuilsNotation, ErreurMetier>>
}
