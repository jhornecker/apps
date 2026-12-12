/**
 * Port `ApplicationsEntra` (LLD § 2.4 ter, UX-E15-F10) : le hub crée et supprime l'application Entra d'un client, et donne le
 * rôle `architecte` au premier architecte. Adaptateurs : `memoire` (simulation, mode dev) et `entra-external-id` (Graph).
 * Le secret généré n'est rendu qu'UNE fois, à l'appelant, qui le chiffre aussitôt ; il n'est ni journalisé ni stocké en clair.
 */

export type NouvelleApplication = { readonly code: string; readonly nom: string; readonly url: string }

export type ApplicationCreee = {
  /** Identifiant d'application (client_id). */
  readonly appId: string
  /** Identifiant de l'objet application (pour la suppression). */
  readonly objectId: string
  readonly nom: string
  readonly secret: string
  /** Date ISO d'expiration du secret. */
  readonly secretExpire: string
}

export type ApplicationsEntra = {
  /** Le compte existe-t-il dans le tenant ? (vérifié AVANT de créer l'application, RG-APP-07) */
  readonly compteExiste: (adresse: string) => Promise<boolean>
  /** appId d'une application qui porte déjà le tag `cadre-client:<code>` (jamais deux applications pour un client). */
  readonly applicationDuCode: (code: string) => Promise<string | undefined>
  readonly creerApplication: (a: NouvelleApplication) => Promise<ApplicationCreee>
  /** Attribue le rôle `architecte` au compte (réessais bornés : réplication d'Entra). */
  readonly attribuerPremierArchitecte: (a: { readonly code: string; readonly appId: string; readonly adresse: string }) => Promise<void>
  /** Supprime l'application seulement si elle porte le tag `cadre-client:<code>` (RG-APP-05). */
  readonly supprimerApplication: (a: { readonly code: string; readonly objectId: string }) => Promise<void>
}

/** Nom de l'application créée : « Cadre <nom> (<code>) ». */
export const nomApplication = (nom: string, code: string): string => `Cadre ${nom} (${code})`
