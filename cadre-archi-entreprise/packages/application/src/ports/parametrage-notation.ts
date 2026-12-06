import type { EtatSeuilsNotation, ModificationSeuils, SeuilsNotation } from '@cadre/domaine'

/**
 * Seuils de la notation (UX-E10, EPIC Q12) rangés dans `parametrage/notation.yaml`. `lire` ne lève jamais pour un contenu invalide :
 * fichier absent ou seuil manquant → défaut ; fichier invalide → défauts et `erreur` (code et chemin, jamais le contenu).
 */
export interface ParametrageNotationPort {
  lire(): Promise<EtatSeuilsNotation>
  /** Écrit les seuils et ajoute la modification en tête de la trace (bornée). */
  ecrire(seuils: SeuilsNotation, trace: Omit<ModificationSeuils, 'seuils'>): Promise<void>
}
