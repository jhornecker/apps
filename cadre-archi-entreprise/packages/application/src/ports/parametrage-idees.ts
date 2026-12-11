import type { ErreurMetier, ReglagesIdees, Result } from '@cadre/domaine'

/** Réglages des idées : ceux du fichier quand il est valide, sinon le dernier valide, sinon le défaut. `erreur` : code neutre, jamais le contenu. */
export type EtatParametrageIdees = {
  readonly reglages: ReglagesIdees
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/**
 * `parametrage/ideation.yaml` (LLD ideation § 5 bis.2) : durée de vie et rappel des idées. `lire` ne lève jamais pour un contenu invalide ; `ecrire` remplace les
 * deux réglages (écriture atomique, file d'écriture) et ne touche jamais un fichier existant invalide (`yaml_invalide`).
 */
export interface ParametrageIdees {
  lire(): Promise<EtatParametrageIdees>
  ecrire(reglages: ReglagesIdees): Promise<Result<ReglagesIdees, ErreurMetier>>
}
