import type { ErreurMetier, ParametragePlanning as Parametrage, Result } from '@cadre/domaine'

/** Paramétrage du planning : celui du fichier quand il est valide, sinon le dernier valide, sinon le défaut (8 trimestres). `erreur` : code neutre, jamais le contenu. */
export type EtatParametragePlanning = {
  readonly parametrage: Parametrage
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/**
 * `parametrage/planning.yaml` (LLD planning-budget-lots § 3.4). `lire` ne lève jamais pour un contenu invalide. `ecrire` remplace le paramétrage dans la file
 * d'écriture ; un fichier existant invalide n'est jamais écrasé (`yaml_invalide`).
 */
export interface ParametragePlanning {
  lire(): Promise<EtatParametragePlanning>
  ecrire(parametrage: Parametrage): Promise<Result<Parametrage, ErreurMetier>>
}
