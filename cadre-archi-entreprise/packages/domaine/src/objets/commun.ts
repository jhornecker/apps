import { z } from 'zod'
import { Lien } from '../liens.ts'
import { InstanceId } from '../id.ts'
import { DateIso } from '../temps.ts'

/** Identifiant de personne issu de l'IdP (`a.durand`) : texte non vide, sans espace de bord. */
export const Personne = z.string().trim().min(1)

const texteNonVide = z.string().trim().min(1)

export const Commentaire = z.strictObject({
  auteur: Personne,
  date: DateIso,
  /** `manuel`, ou l'ID de la revue dont la transcription est la source. */
  source: z.union([z.literal('manuel'), InstanceId]),
  texte: texteNonVide,
  /** Badge « Architecte » ou « Gouvernance » d'un commentaire d'idée (UX-E17) : posé par `commenterIdee` d'après les rôles de l'auteur ; absent ailleurs. */
  role: z.enum(['architecte', 'gouvernance']).optional(),
})
export type Commentaire = z.infer<typeof Commentaire>

/** Chemin relatif sous `documents/`, sans remontée de répertoire ni chemin absolu. */
export const CheminPieceJointe = z
  .string()
  .regex(/^documents\/[^\\\0]+$/)
  .refine((c) => !c.split('/').some((s) => s === '..' || s === '.' || s === ''), { message: 'chemin_interdit' })

export const PieceJointe = z.strictObject({
  nom: texteNonVide,
  chemin: CheminPieceJointe,
  type: z.string().min(1).optional(),
  ajoutePar: Personne,
  date: DateIso,
})
export type PieceJointe = z.infer<typeof PieceJointe>

/** Champs communs à tous les types (les quatre dates/auteurs sont gérés par l'outil). */
export const champsCommuns = {
  titre: texteNonVide,
  tags: z.array(z.string().min(1)).default([]),
  creeLe: DateIso,
  creePar: Personne,
  modifieLe: DateIso,
  modifiePar: Personne,
  liens: z.array(Lien).default([]),
  commentaires: z.array(Commentaire).default([]),
  piecesJointes: z.array(PieceJointe).default([]),
  /** Corps markdown (justification, compte rendu…), séparé de l'en-tête par l'adaptateur `fichiers`. */
  corps: z.string().default(''),
} as const
