import type { ErreurMetier, PersonneAnnuaire, Result, RoleAnnuaire } from '@cadre/domaine'

/** Refus d'un annuaire : une règle de personne (`personne_refusee`) ou l'annuaire absent, injoignable ou mal répondant (`annuaire_indisponible`). */
export type ErreurAnnuaire = Extract<ErreurMetier, { code: 'personne_refusee' | 'annuaire_indisponible' }>

/**
 * Port `AnnuairePersonnes` (UX-E15-F07, LLD § 2.4 bis) : les personnes et leurs rôles, chez le fournisseur d'identité. Cadre n'en stocke aucune.
 * Les adaptateurs traduisent les refus de leur fournisseur en `ErreurAnnuaire` ; le contrôle du rôle de l'appelant et les règles
 * (domaines, dernier architecte) sont dans les use cases, qui les posent AVANT tout appel (le fournisseur les rejoue en défense).
 * `par` est l'identifiant de l'utilisateur courant, pour le journal du fournisseur.
 */
export interface AnnuairePersonnes {
  /** Faux pour l'adaptateur `aucun` : l'écran est masqué, les rôles se gèrent dans le portail du fournisseur. */
  readonly actif: boolean
  /** Domaines de messagerie admis (déclarés par l'opérateur, lecture seule) ; vide : aucun filtre. */
  domainesAutorises(): readonly string[]
  lister(): Promise<Result<readonly PersonneAnnuaire[], ErreurAnnuaire>>
  inviter(demande: { readonly adresse: string; readonly nom: string; readonly role: RoleAnnuaire; readonly par: string }): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>>
  changerRole(id: string, role: RoleAnnuaire, par: string): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>>
  retirerAcces(id: string, par: string): Promise<Result<null, ErreurAnnuaire>>
}
