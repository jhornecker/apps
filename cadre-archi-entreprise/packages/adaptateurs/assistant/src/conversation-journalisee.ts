import type { Result } from '@cadre/domaine'
import type { AssistantConversationnel, DemandeTour, ErreurAssistant, TourModele } from '@cadre/application'
import type { Journaliser } from './journalise.ts'

/** Décore un assistant conversationnel : chaque échec laisse une ligne JSON (usage, code, statut HTTP). Jamais la clé, l'URL ni le contenu. */
export class ConversationJournalisee implements AssistantConversationnel {
  constructor(
    private readonly interne: AssistantConversationnel,
    private readonly journaliser: Journaliser,
  ) {}

  get actif(): boolean {
    return this.interne.actif
  }

  async tourner(demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>> {
    const r = await this.interne.tourner(demande)
    if (!r.ok && this.interne.actif) {
      const e = r.erreur as { code: string; statut?: number; raison?: string }
      this.journaliser(JSON.stringify({ evenement: 'assistant_echec', usage: 'conversation', code: e.code, ...(e.statut === undefined ? {} : { statut: e.statut }), ...(e.raison === undefined ? {} : { raison: e.raison }) }))
    }
    return r
  }
}
