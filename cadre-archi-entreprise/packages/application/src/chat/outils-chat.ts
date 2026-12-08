import type { BlocChat, Conversation } from '@cadre/domaine'
import type { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import type { Action } from '../securite/permissions.ts'
import type { DepsChat } from './deps.ts'

/** Ce qu'un outil propre au chat (qui touche la conversation elle-même) demande à l'orchestrateur de faire. */
export type SortieOutilChat = {
  readonly contenu: string
  readonly erreur: boolean
  /** Blocs d'interface à joindre au message de l'assistant (question, proposition). */
  readonly blocs?: readonly BlocChat[]
  /** Transformation de la conversation à enregistrer (appliquée sous le verrou de conversation). */
  readonly transformer?: (c: Conversation) => Conversation
  /** Arrête le tour après cet outil : le modèle n'est pas rappelé (question posée, proposition à confirmer). */
  readonly arreter?: boolean
  /** Erreur à dire au client (événement `erreur` du flux) avec ses paramètres, en plus du résultat rendu au modèle (ex. `segment_trop_grand { nombre, plafond }`). */
  readonly erreurClient?: { readonly code: string; readonly parametres: Readonly<Record<string, string | number>> }
}

export type ContexteOutilChat = {
  readonly deps: DepsChat
  readonly utilisateur: Utilisateur
  readonly conversation: Conversation
  /** Le tour a lu des données non fiables (fichier déposé, résultat d'outil) avant cet appel. */
  readonly donneesLues: boolean
}

/**
 * Outil propre au chat : il agit sur la conversation (poser une question, enregistrer une proposition), jamais sur le
 * référentiel. Jamais exposé par le serveur MCP (il n'a de sens que dans une conversation).
 */
export type OutilChat = {
  readonly nom: string
  readonly description: string
  readonly entree: z.ZodType
  /** Action de la matrice dont les rôles décident si l'outil est proposé au modèle. */
  readonly action: Action
  executer(contexte: ContexteOutilChat, entree: unknown): Promise<SortieOutilChat>
}
