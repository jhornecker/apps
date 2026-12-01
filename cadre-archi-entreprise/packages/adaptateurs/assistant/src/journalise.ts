import type { Result } from '@cadre/domaine'
import type { Assistant, DemandeAssistant, ErreurAssistant, ReponseAssistant } from '@cadre/application'

export type Journaliser = (ligne: string) => void

/**
 * Décore un assistant : chaque échec d'appel laisse une ligne JSON (usage, code, statut HTTP). Jamais la clé,
 * l'URL, ni le contenu des prompts ou des réponses.
 */
export class AssistantJournalise implements Assistant {
  constructor(
    private readonly interne: Assistant,
    private readonly journaliser: Journaliser,
  ) {}

  get actif(): boolean {
    return this.interne.actif
  }

  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    const r = await this.interne.completer(demande)
    if (!r.ok && this.interne.actif) {
      const e = r.erreur as { code: string; statut?: number; raison?: string }
      this.journaliser(JSON.stringify({ evenement: 'assistant_echec', usage: demande.usage, code: e.code, ...(e.statut === undefined ? {} : { statut: e.statut }), ...(e.raison === undefined ? {} : { raison: e.raison }) }))
    }
    return r
  }
}
