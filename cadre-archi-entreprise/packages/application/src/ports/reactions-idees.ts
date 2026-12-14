import type { ErreurMetier, IdeId, ReactionsIdees, Result } from '@cadre/domaine'

/**
 * Réactions aux idées (UX-E17, LLD § 2.4) : les soutiens `ideation/reactions.json` (exportés) et les « Pas pour moi » `parametrage/idees-passees.json`
 * (privés, exclus de l'export). Ni l'un ni l'autre ne crée de version de fiche. Un fichier invalide donne une erreur et n'est jamais écrasé ;
 * un fichier absent : aucune réaction. Les écritures sont sérialisées (deux soutiens simultanés ne s'écrasent pas).
 */
export interface DepotReactionsIdees {
  /** Tous les soutiens, par idée (la liste des votants ne sort jamais de l'application). */
  soutiens(): Promise<Result<ReactionsIdees, ErreurMetier>>
  /** Ajoute le soutien de `personne`, ou le retire s'il existe (D5). Rend le total et l'état de la personne. */
  basculerSoutien(idee: IdeId, personne: string): Promise<Result<{ readonly votes: number; readonly aVote: boolean }, ErreurMetier>>
  /** Ajoute ces personnes aux soutiens de l'idée (fusion, UX-E24) et rend celles **réellement ajoutées** (pas celles qui soutenaient déjà). Une seule écriture. */
  ajouterSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<readonly string[], ErreurMetier>>
  /** Retire ces personnes des soutiens de l'idée (annulation d'une fusion) ; celles qui n'y sont plus sont ignorées. Une seule écriture. */
  retirerSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<void, ErreurMetier>>
  /** Les idées « Pas pour moi » d'une personne, et seulement les siennes. */
  passees(personne: string): Promise<Result<readonly IdeId[], ErreurMetier>>
  /** Pose ou retire le « Pas pour moi » d'une personne. */
  definirPassee(personne: string, idee: IdeId, passee: boolean): Promise<Result<void, ErreurMetier>>
  /** Retire toutes les réactions d'une idée supprimée : ses soutiens et le « Pas pour moi » de chaque personne (I5, `supprimerIdee`). */
  retirerIdee(idee: IdeId): Promise<Result<void, ErreurMetier>>
}
