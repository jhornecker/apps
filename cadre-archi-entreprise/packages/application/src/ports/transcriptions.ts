import type { ErreurMetier, FournisseurTranscription, Result, SegmentTranscription } from '@cadre/domaine'

/**
 * Ce qu'on demande à une source : Teams (lien d'invitation de la réunion), Plaud (identifiant d'enregistrement) ou un
 * fichier déposé à la main. Une demande d'un autre fournisseur est refusée (`transcription_refusee`).
 */
export type DemandeTranscription =
  | { readonly fournisseur: 'teams'; readonly reunion: string }
  | { readonly fournisseur: 'plaud'; readonly reunion: string }
  | { readonly fournisseur: 'manuel'; readonly fichier: { readonly nom: string; readonly octets: Uint8Array } }

/** Transcription rendue par une source : intervenants et segments déjà nettoyés ; le use case la valide par schéma. */
export type TranscriptionLue = {
  readonly reference: string
  readonly intervenants: readonly string[]
  readonly segments: readonly SegmentTranscription[]
}

export type ErreurTranscription = Extract<
  ErreurMetier,
  { code: 'transcription_indisponible' | 'transcription_introuvable' | 'transcription_refusee' | 'import_refuse' }
>

/**
 * Récupère la transcription d'une réunion, avec ses intervenants. Le contenu est une donnée non fiable : l'adaptateur
 * ne l'interprète jamais, plafonne sa taille, et ne laisse sortir ni secret ni corps de réponse dans ses erreurs.
 */
export interface SourceTranscriptions {
  readonly fournisseur: FournisseurTranscription
  recuperer(demande: DemandeTranscription): Promise<Result<TranscriptionLue, ErreurTranscription>>
}

/** Les sources configurées, par fournisseur. Une source absente rend `transcription_indisponible`. */
export type SourcesTranscriptions = Readonly<Partial<Record<FournisseurTranscription, SourceTranscriptions>>>
