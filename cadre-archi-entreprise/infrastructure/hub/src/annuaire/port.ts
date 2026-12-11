/**
 * Port `Annuaire` (LLD § 2.4 bis) : les personnes et leurs rôles, dans le CIAM. Deux adaptateurs : `memoire` (tests, mode dev)
 * et `entra-external-id` (Microsoft Graph). Le hub ne stocke aucun compte : il lit et écrit le CIAM.
 */

export const ROLES = ['architecte', 'decideur', 'responsable_production', 'porteur', 'lecteur'] as const
/** Rôles d'application indispensables dans le CIAM d'un client ; `responsable_production` est facultatif (absent d'un tenant créé avant son introduction : signalé, pas bloquant). */
export const ROLES_OBLIGATOIRES = ['architecte', 'decideur', 'porteur', 'lecteur'] as const
export type Role = (typeof ROLES)[number]

export const estRole = (v: unknown): v is Role => typeof v === 'string' && (ROLES as readonly string[]).includes(v)

export type Personne = {
  /** Identifiant de l'annuaire (objet utilisateur), opaque pour l'appelant. */
  readonly id: string
  readonly adresse: string
  readonly nom: string
  /** `null` : compte présent dans le CIAM (ex. arrivé par le SSO) mais sans rôle sur l'application du client. */
  readonly role: Role | null
}

/** L'application du client dans le CIAM : un identifiant d'application (`idp.client_id` du descripteur) par client. */
export type ApplicationClient = { readonly code: string; readonly appId: string }

export type Annuaire = {
  /** Comptes dont l'adresse est dans `domaines`, avec leur rôle sur CETTE application (ou `null`). */
  readonly lister: (app: ApplicationClient, domaines: readonly string[]) => Promise<readonly Personne[]>
  readonly obtenir: (app: ApplicationClient, id: string) => Promise<Personne | undefined>
  /** Crée le compte local s'il n'existe pas (ou retrouve le compte fédéré) puis lui attribue le rôle. */
  readonly inviter: (app: ApplicationClient, p: { adresse: string; nom: string; role: Role }) => Promise<Personne>
  readonly changerRole: (app: ApplicationClient, id: string, role: Role) => Promise<Personne>
  /** Retire l'attribution de rôle sur l'application ; le compte du CIAM n'est pas supprimé. */
  readonly retirerAcces: (app: ApplicationClient, id: string) => Promise<void>
}

export type CodeErreurAnnuaire = 'indisponible' | 'introuvable' | 'refuse' | 'mal_configure'

export class ErreurAnnuaire extends Error {
  readonly code: CodeErreurAnnuaire
  constructor(code: CodeErreurAnnuaire, message: string) {
    super(message)
    this.code = code
  }
}
