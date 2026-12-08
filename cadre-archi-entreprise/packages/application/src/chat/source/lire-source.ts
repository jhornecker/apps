import { err, type Conversation, type FichierId, type GenreSource, type Initiative, type RepereSource, type Result } from '@cadre/domaine'
import type { DesignationSource } from './schemas.ts'

/**
 * RG-SRC-01 (UX-E13-L3) : la source est lue **par le code**, jamais recopiée par le modèle. `texte` est la source entière (messages, passages
 * ou réponses), `passages` la même en morceaux repérés ; elle ne sort jamais de l'application sauf vers le modèle d'analyse, en bloc délimité.
 */
export type SourceLue = {
  readonly genre: GenreSource
  readonly fichier: FichierId | null
  /** Rang absolu du message de l'utilisateur lu (texte collé) ; nul sinon. */
  readonly message: number | null
  /** Nom assaini du fichier ; nul pour le texte collé et la Qualification. */
  readonly nom: string | null
  readonly texte: string
  readonly passages: readonly { readonly repere: RepereSource; readonly texte: string }[]
  /** Empreinte du texte (`empreinteTexte`) : une source changée n'est pas réutilisée. */
  readonly empreinte: string
}

export type RefusSource = { readonly code: 'source_vide' | 'source_trop_longue' | 'format_source' | 'fichier_introuvable' | 'qualification_vide' | 'source_incompatible' }

/**
 * Lit la source désignée. Texte collé : le `n`-ième message de l'utilisateur en partant de la fin. Document : les passages du fichier de la
 * conversation (`xlsx` : `format_source`). Qualification : une ligne par réponse non vide, `[question] (validée | non validée) réponse`
 * (`initiative` nulle : `source_incompatible`). Au-delà de `LIMITES_CHAT.sourceCaracteres` : `source_trop_longue`, jamais tronquée.
 * **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const lireSource = (conversation: Conversation, initiative: Initiative | null, designation: DesignationSource): Result<SourceLue, RefusSource> => {
  void conversation
  void initiative
  void designation
  return err({ code: 'source_vide' })
}
