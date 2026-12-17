import type { ErreurMetier, ModeleChecklistMep, Result } from '@cadre/domaine'

/** Modèle de checklist : celui du fichier quand il est valide, sinon le dernier valide, sinon le modèle Cadre. `erreur` : code neutre, jamais le contenu. */
export type EtatParametrageChecklistMep = {
  readonly modele: ModeleChecklistMep
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/**
 * `parametrage/checklist-mep.yaml` (LLD seance-mep § 2.1) : le modèle de checklist du comité de mise en production. `lire` ne lève jamais pour un contenu invalide ;
 * `ecrire` remplace le modèle (écriture atomique, file d'écriture) et ne touche jamais un fichier existant invalide (`yaml_invalide`).
 */
export interface ParametrageChecklistMep {
  lire(): Promise<EtatParametrageChecklistMep>
  ecrire(modele: ModeleChecklistMep): Promise<Result<ModeleChecklistMep, ErreurMetier>>
}
