import type { Diagnostic } from '../commandes/appel-assistant.ts'
import type { DepsEcriture } from '../commandes/commun.ts'
import type { Aleatoire, DepotConversations } from '../ports/depot-conversations.ts'
import type { AssistantConversationnel } from '../ports/conversation.ts'
import type { JournalIa } from '../ports/assistant.ts'
import type { LecteurDocuments } from '../ports/documents.ts'

/** Dépendances du chat : le dépôt de conversations et le port conversationnel sont facultatifs (sans eux, le chat est indisponible). */
export type DepsChat = DepsEcriture & {
  conversationnel?: AssistantConversationnel | undefined
  conversations?: DepotConversations | undefined
  traces?: JournalIa | undefined
  diagnostic?: Diagnostic | undefined
  aleatoire?: Aleatoire | undefined
  lecteurDocuments?: LecteurDocuments | undefined
  tailleMaxImport?: number | undefined
  /** Réglages (`CADRE_CHAT_*`) : budget de contexte en jetons, conservation en jours. */
  chat?: { readonly contexteJetons?: number | undefined; readonly conservationJours?: number | undefined } | undefined
}
