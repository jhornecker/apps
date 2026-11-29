export type RefusAcces = {
  /** Identifiant de l'utilisateur, absent si non authentifié. Jamais de nom, de jeton ni de groupe. */
  readonly utilisateur?: string
  readonly usecase: string
  /** ID de l'objet visé, s'il y en a un. Jamais son contenu. */
  readonly objet?: string
  readonly raison: 'non_authentifie' | 'role_insuffisant'
}

/** Trace des refus d'accès. */
export interface JournalAcces {
  refus(refus: RefusAcces): void
}
