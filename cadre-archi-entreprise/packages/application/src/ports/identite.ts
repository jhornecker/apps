import type { Role } from '@cadre/domaine'

/** Utilisateur courant : identifiant de l'IdP (pas de donnée personnelle superflue) et rôles issus des groupes. */
export type Utilisateur = {
  readonly id: string
  readonly roles: readonly Role[]
}

/** Utilisateur de la requête en cours. Une instance par requête ; `undefined` si personne n'est authentifié. */
export interface Identite {
  utilisateur(): Utilisateur | undefined
}
