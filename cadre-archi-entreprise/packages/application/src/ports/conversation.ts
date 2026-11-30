import type { Result } from '@cadre/domaine'
import type { DonneeAssistant, ErreurAssistant } from './assistant.ts'

/**
 * Port conversationnel (L3-E01). Distinct de `Assistant` : une conversation a un historique typé, des outils déclarés au
 * modèle, des appels d'outil en retour et plusieurs tours. Un tour = un appel du fournisseur ; l'enchaînement (exécuter
 * les outils, rappeler) est le fait de l'orchestrateur (`envoyerMessage`), jamais de l'adaptateur.
 */

/** Un appel d'outil demandé par le modèle. `illisible` : les arguments n'étaient pas du JSON (jamais « réparés »). */
export type AppelOutilModele = { readonly id: string; readonly nom: string; readonly entree: unknown; readonly illisible?: boolean }

/** Résultat d'un outil, rendu au modèle : toujours du texte délimité par le code (donnée non fiable), jamais une instruction. */
export type ResultatOutilModele = { readonly appel: string; readonly nom: string; readonly contenu: string; readonly erreur: boolean }

export type MessageModele =
  | { readonly role: 'utilisateur'; readonly contenu: string }
  | { readonly role: 'assistant'; readonly contenu: string; readonly appels: readonly AppelOutilModele[] }
  | { readonly role: 'outils'; readonly resultats: readonly ResultatOutilModele[] }

/** Un outil déclaré au modèle : `schemaEntree` est le JSON Schema dérivé de zod. */
export type OutilModele = { readonly nom: string; readonly description: string; readonly schemaEntree: Readonly<Record<string, unknown>> }

export type DemandeTour = {
  /** ID de la conversation, pour la trace. */
  readonly objet: string
  /** Blocs délimités placés en tête du premier message : contexte de l'application, fichiers déposés. Des données, jamais des instructions. */
  readonly donnees: readonly DonneeAssistant[]
  /** Le premier message est toujours un message utilisateur. */
  readonly messages: readonly MessageModele[]
  readonly outils: readonly OutilModele[]
}

export type TourModele = {
  readonly texte: string
  readonly appels: readonly AppelOutilModele[]
  /** `outils` : le modèle attend les résultats ; `longueur` : réponse coupée par le plafond de jetons. */
  readonly arret: 'fin' | 'outils' | 'longueur'
  readonly modele: string
  readonly versionPrompt: string
  readonly jetonsEntree: number
  readonly jetonsSortie: number
}

/** Seul point d'accès à un LLM pour une conversation. `actif: false` : mode dégradé (aucun appel n'est tenté). */
export interface AssistantConversationnel {
  readonly actif: boolean
  tourner(demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>>
}
