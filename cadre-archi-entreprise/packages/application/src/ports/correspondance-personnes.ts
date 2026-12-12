/**
 * Correspondance entre l'identifiant de session d'une personne (`Utilisateur.id`, `sub` du jeton) et son identifiant d'annuaire (`Utilisateur.idAnnuaire`,
 * `oid` chez Entra), LLD `docs/lld/noms-personnes.md`. Tenue par le code (use cases d'idéation), lue par l'adaptateur des noms.
 */
export interface CorrespondancePersonnes {
  /** Enregistre la correspondance si elle est nouvelle ou a changé ; rien sinon. */
  noter(id: string, idAnnuaire: string): Promise<void>
  /** Les identifiants d'annuaire connus pour ces identifiants de session ; un identifiant inconnu est absent du résultat. */
  idsAnnuaire(ids: readonly string[]): Promise<Readonly<Record<string, string>>>
}
