import type { Diagnostic } from '../commandes/appel-assistant.ts'
import type { DepsCollecte } from '../commandes/importer-collecte.ts'
import type { Aleatoire, DepotConversations } from '../ports/depot-conversations.ts'
import type { AssistantConversationnel } from '../ports/conversation.ts'
import type { Assistant, JournalIa } from '../ports/assistant.ts'
import type { LecteurDocuments } from '../ports/documents.ts'
import type { EcrivainClasseur, LecteurClasseur } from '../ports/import.ts'
import type { Registre } from './registre.ts'
import type { CommandesCatalogue } from '../ports/commandes-catalogue.ts'

/**
 * Dépendances du chat : le dépôt de conversations et le port conversationnel sont facultatifs (sans eux, le chat est indisponible).
 * `DepsCollecte` : lecteur de classeur, portefeuilles et extensions de la collecte en masse (UX-E11).
 */
export type DepsChat = DepsCollecte & {
  conversationnel?: AssistantConversationnel | undefined
  /** Appel ponctuel d'un usage d'analyse (`remplir_source`, `valeur_qualification`, UX-E13-L3 ; `colonnes_source`, UX-E13-L5), à côté du port conversationnel. */
  assistant?: Assistant | undefined
  conversations?: DepotConversations | undefined
  traces?: JournalIa | undefined
  /** UX-E18-F07 : registre d'outils de lecture de l'assistant fourni par l'API (tools du MCP, jeton interne). Absent (réglage `inactif`) : l'assistant n'a plus d'outil de lecture des données. */
  registreOutils?: Registre | undefined
  /** UX-E18-F08 : commandes du catalogue que l'assistant peut proposer (carte, confirmation). Absent : l'outil `proposer_commande` n'est pas offert. */
  commandes?: CommandesCatalogue | undefined
  diagnostic?: Diagnostic | undefined
  aleatoire?: Aleatoire | undefined
  lecteurDocuments?: LecteurDocuments | undefined
  /** UX-E13-L5 : lecteur csv d'une source libre (`LecteurCsv`) et écrivain du fichier d'arbitrage (`EcrivainXlsx`) ; sans eux, un csv est refusé et le fichier d'arbitrage indisponible. */
  lecteurCsv?: LecteurClasseur | undefined
  ecrivain?: EcrivainClasseur | undefined
  tailleMaxImport?: number | undefined
  /** Réglages (`CADRE_CHAT_*`) : budget de contexte en jetons, conservation en jours. */
  chat?: { readonly contexteJetons?: number | undefined; readonly conservationJours?: number | undefined } | undefined
}
