import { err, type Result } from '@cadre/domaine'
import type { AssistantConversationnel, ErreurAssistant, TourModele } from '@cadre/application'

/** Aucun fournisseur : mode dégradé, aucun appel n'est tenté. */
export class ConversationAucune implements AssistantConversationnel {
  readonly actif = false
  async tourner(): Promise<Result<TourModele, ErreurAssistant>> {
    return err({ code: 'assistant_indisponible' })
  }
}
