import type { Result } from '@cadre/domaine'

/** `notification_indisponible` : service absent, réseau, délai, authentification. `notification_refusee` : message ou adresse refusés. */
export type ErreurNotification = { readonly code: 'notification_indisponible' } | { readonly code: 'notification_refusee' }

/** Un mail texte brut : titre et lien seulement, jamais le contenu d'un objet (spec : aucun contenu sensible). */
export type Mail = {
  readonly destinataire: string
  readonly sujet: string
  readonly texte: string
}

/** Envoi des alertes et du résumé hebdomadaire. Un mail par appel ; aucune file, aucun accusé de réception. */
export interface Notification {
  envoyer(mail: Mail): Promise<Result<void, ErreurNotification>>
}
