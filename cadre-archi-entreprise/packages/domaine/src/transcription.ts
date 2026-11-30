import { z } from 'zod'
import { InstanceId } from './id.ts'
import { DateIso } from './temps.ts'
import { Personne } from './objets/commun.ts'

export const FOURNISSEURS_TRANSCRIPTION = ['teams', 'plaud', 'manuel'] as const
export const FournisseurTranscription = z.enum(FOURNISSEURS_TRANSCRIPTION)
export type FournisseurTranscription = z.infer<typeof FournisseurTranscription>

/** Plafonds d'une transcription : une donnée non fiable est toujours bornée. */
export const MAX_SEGMENTS = 20_000
export const MAX_TEXTE_SEGMENT = 4000
export const MAX_CARACTERES_TRANSCRIPTION = 1_000_000
export const MAX_INTERVENANTS = 200

/** Un segment : un locuteur (vide si inconnu), un début, un texte sur une seule ligne. Son numéro est son rang (à partir de 1). */
export const SegmentTranscription = z.strictObject({
  locuteur: z.string().max(200),
  debut: z.string().regex(/^\d{2}:\d{2}:\d{2}$/).nullable(),
  texte: z.string().min(1).max(MAX_TEXTE_SEGMENT),
})
export type SegmentTranscription = z.infer<typeof SegmentTranscription>

/** Transcription d'une revue : contrat de livrable (pièce jointe de la revue), pas un type d'objet du référentiel. */
export const Transcription = z
  .strictObject({
    revue: InstanceId,
    fournisseur: FournisseurTranscription,
    reference: z.string().max(200),
    importeLe: DateIso,
    importePar: Personne,
    intervenants: z.array(z.string().max(200)).max(MAX_INTERVENANTS),
    segments: z.array(SegmentTranscription).min(1).max(MAX_SEGMENTS),
  })
  .refine((t) => t.segments.reduce((n, s) => n + s.texte.length, 0) <= MAX_CARACTERES_TRANSCRIPTION, { message: 'transcription_trop_longue' })
export type Transcription = z.infer<typeof Transcription>
