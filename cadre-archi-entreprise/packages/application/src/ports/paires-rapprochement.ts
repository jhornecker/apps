import type { ClePaire, ErreurMetier, PaireDecidee, PairesRapprochement, Result } from '@cadre/domaine'

/**
 * Paires décidées du rapprochement (UX-E24, LLD rapprochement-doublons § 2.1) : `rapprochement/paires.json`, exporté avec le référentiel. Fichier absent : aucune paire.
 * Fichier invalide : erreur, jamais écrasé. Les écritures sont sérialisées. Aucun historique de version : la trace est dans la fiche (`fusion`).
 */
export interface DepotPairesRapprochement {
  /** Toutes les paires décidées. */
  lire(): Promise<Result<PairesRapprochement, ErreurMetier>>
  /** Pose la décision d'une paire ; `paire_deja_decidee` si la clé existe déjà (aucune écriture). */
  decider(cle: ClePaire, paire: PaireDecidee): Promise<Result<void, ErreurMetier>>
  /** Retire la paire (annulation d'une fusion) ; sans effet si elle n'existe pas. */
  retirer(cle: ClePaire): Promise<Result<void, ErreurMetier>>
}
