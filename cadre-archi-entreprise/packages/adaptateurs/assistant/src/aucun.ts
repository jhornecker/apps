import { err, type Result } from '@cadre/domaine'
import type { Assistant, ErreurAssistant, ReponseAssistant } from '@cadre/application'

/** Aucun fournisseur : mode dégradé, aucun appel n'est tenté. */
export class AssistantAucun implements Assistant {
  readonly actif = false
  async completer(): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    return err({ code: 'assistant_indisponible' })
  }
}
