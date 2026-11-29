export * from './graph.ts'
export * from './smtp.ts'
export * from './configuration.ts'

import { err, type Result } from '@cadre/domaine'
import type { ErreurNotification, Notification } from '@cadre/application'

/** Mode `aucun` : aucun envoi n'est configuré, tout appel échoue proprement (jamais d'envoi silencieusement perdu). */
export class NotificationAucune implements Notification {
  async envoyer(): Promise<Result<void, ErreurNotification>> {
    return err({ code: 'notification_indisponible' })
  }
}
