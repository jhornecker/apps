import type { ClasseLigneMasseApi, ConversationVueApi, EtatChatApi, FichierVueApi, PageLignesMasseApi, PropositionVueApi, ResumeConversationApi } from './chat.types'
import type { TransportApi } from './transport'

/** Client d'API du chat assistant (L3-E01) : seul endroit où les chemins `chat/…` et les commandes du chat sont écrits. */
export const PREFIXES = ['chat/'] as const

/** Lien de téléchargement du fichier d'arbitrage d'une masse (`GET chat/…/arbitrage.xlsx`, par le BFF) : un lien `download`, pas un appel du transport. */
export const urlArbitrageChat = (e: { conversation: string; proposition: string }): string =>
  `/api/chat/conversations/${encodeURIComponent(e.conversation)}/propositions/${encodeURIComponent(e.proposition)}/arbitrage.xlsx`

/** Entrée commune des gestes sur une proposition. */
type EntreeProposition = { conversation: string; proposition: string }
type EntreeJeton = EntreeProposition & { jeton: string }

export const creerApiChat = (t: Pick<TransportApi, 'lire' | 'ecrire' | 'flux'>) => ({
  // Lectures
  lireEtatChat: (): Promise<EtatChatApi> => t.lire<EtatChatApi>('chat/etat'),
  listerConversations: (): Promise<ResumeConversationApi[]> => t.lire<ResumeConversationApi[]>('chat/conversations'),
  lireConversation: (e: { id: string }): Promise<ConversationVueApi> => t.lire<ConversationVueApi>(`chat/conversations/${encodeURIComponent(e.id)}`),
  /** Une page de lignes d'une masse ; `issue` absent : toutes les lignes. */
  lireLignesMasse: (e: EntreeProposition & { page: number; issue?: ClasseLigneMasseApi }): Promise<PageLignesMasseApi> =>
    t.lire<PageLignesMasseApi>(
      `chat/conversations/${encodeURIComponent(e.conversation)}/propositions/${encodeURIComponent(e.proposition)}/lignes?page=${e.page}${e.issue === undefined ? '' : `&issue=${e.issue}`}`,
    ),

  // Message en flux (SSE) : la réponse brute est lue par la session.
  envoyerMessage: (corps: unknown, signal?: AbortSignal): Promise<Response> => t.flux('chat/messages', corps, signal),

  // Conversations
  creerConversation: (): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/creerConversation', 'POST', {}),
  supprimerConversation: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/supprimerConversation', 'POST', e),

  // Fichiers déposés
  deposerFichierChat: (e: { conversation: string; nom: string; contenuBase64: string }): Promise<FichierVueApi> =>
    t.ecrire<FichierVueApi>('commandes/deposerFichierChat', 'POST', e),
  retirerFichierChat: (e: { conversation: string; fichier: string }): Promise<void> => t.ecrire<undefined>('commandes/retirerFichierChat', 'POST', e),

  // Propositions
  confirmerProposition: (e: EntreeJeton): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/confirmerProposition', 'POST', e),
  confirmerModification: (e: EntreeJeton): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/confirmerModification', 'POST', e),
  confirmerCommande: (e: EntreeJeton): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/confirmerCommande', 'POST', e),
  confirmerMasse: (e: EntreeJeton): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/confirmerMasse', 'POST', e),
  reprendreMasse: (e: EntreeProposition): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/reprendreMasse', 'POST', e),
  arreterMasse: (e: EntreeProposition): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/arreterMasse', 'POST', e),
  annulerProposition: (e: EntreeProposition): Promise<PropositionVueApi> => t.ecrire<PropositionVueApi>('commandes/annulerProposition', 'POST', e),
})
export type ApiChat = ReturnType<typeof creerApiChat>
export const useApiChat = (): ApiChat => creerApiChat(useApi())
