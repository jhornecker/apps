import type { Role } from '@cadre/domaine'

/** Utilisateur courant : identifiant de l'IdP (pas de donnée personnelle superflue) et rôles issus des groupes. */
export type Utilisateur = {
  readonly id: string
  readonly roles: readonly Role[]
  /**
   * Identifiant de la personne dans l'annuaire du CIAM (UX-E15-F07) : revendication `oid` d'Entra, à défaut `sub`. Chez Entra, `sub` est
   * propre à chaque application et ne correspond pas à l'identifiant Graph ; l'annuaire des personnes compare donc sur celui-ci.
   */
  readonly idAnnuaire?: string
  /** Nom complet porté par le jeton (revendication `name`), quand l'IdP le donne : sert à afficher la personne connectée sans annuaire. Jamais stocké. */
  readonly nom?: string
}

/** Utilisateur de la requête en cours. Une instance par requête ; `undefined` si personne n'est authentifié. */
export interface Identite {
  utilisateur(): Utilisateur | undefined
}

/**
 * Levée par le vérificateur de jetons quand le jeton est valide mais que l'adresse de son porteur n'est pas dans les domaines de messagerie
 * autorisés (UX-E15-F08, `CADRE_DOMAINES_AUTORISES`) : l'appelant répond 403 `domaine_non_autorise`, distinct du 401 d'un jeton invalide.
 * Ne porte aucune adresse.
 */
export class ErreurDomaineNonAutorise extends Error {
  readonly code = 'domaine_non_autorise'
  constructor() {
    super('domaine_non_autorise')
  }
}
