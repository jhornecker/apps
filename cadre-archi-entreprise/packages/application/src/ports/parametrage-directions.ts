import type { Direction, ErreurMetier, ParametrageDirections as Parametrage, Result } from '@cadre/domaine'

/** Directions proposées au champ sponsor : celles du fichier quand il est valide, sinon la dernière valide, sinon le défaut (aucune). `erreur` : code neutre, jamais le contenu. */
export type EtatParametrageDirections = {
  readonly parametrage: Parametrage
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/**
 * `parametrage/directions.yaml` (LLD wizards-porteur-serveur § 2.7, RG-PB-08). `lire` ne lève jamais pour un contenu invalide. `ecrire` remplace la liste entière dans la
 * file d'écriture ; un fichier existant invalide n'est jamais écrasé (`yaml_invalide`).
 */
export interface ParametrageDirections {
  lire(): Promise<EtatParametrageDirections>
  ecrire(directions: readonly Direction[]): Promise<Result<Parametrage, ErreurMetier>>
}
