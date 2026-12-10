import type { ErreurMetier, ParametragePerimetres as Parametrage, PerimetreUtilisateur, Result } from '@cadre/domaine'

/** Périmètres déclarés : ceux du fichier quand il est valide, sinon le dernier valide, sinon le défaut. `erreur` : code neutre et chemin, jamais le contenu. */
export type EtatParametragePerimetres = {
  readonly parametrage: Parametrage
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/**
 * `parametrage/perimetres.yaml` (LLD flash-profil 2.3) : qui voit quel portefeuille ou quelle direction dans son Flash. `lire` ne lève jamais pour un contenu
 * invalide. `ecrire` remplace le périmètre d'une personne (un périmètre vide la retire) dans la file d'écriture ; un fichier existant invalide n'est jamais
 * écrasé (`yaml_invalide`).
 */
export interface ParametragePerimetres {
  lire(): Promise<EtatParametragePerimetres>
  ecrire(utilisateur: string, perimetre: PerimetreUtilisateur): Promise<Result<Parametrage, ErreurMetier>>
}
