import { z } from 'zod'
import {
  AvisFamille, NoteArchitecte, NoteSurCinq,
  type AvisFamilleArchitecture as Avis, type CibleAvis, type NotationArchitecture,
} from './notation-champs.ts'
import { FamilleRegle, NiveauRegle, type Regle } from './objets/regle.ts'
import { comparerCodes } from './ordre-ids.ts'

// Note d'architecture à trois niveaux (UX-E10-F06) : niveaux 1 et 2, fonctions pures ; le niveau règle par règle est la conformité de l'application (UX-E19).

/** Barème des avis du niveau 2 (RG-NAR-02). */
export const BAREME_AVIS_ARCHITECTURE: Record<Avis, number> = { conforme: 5, ecarts_mineurs: 3, ecart_majeur: 1 }

/** Moyenne arrondie (règle de F01 : demi vers le haut), `null` sans valeur. */
const moyenneArrondie = (valeurs: readonly number[]): number | null =>
  valeurs.length === 0 ? null : Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length)

/** Note du niveau 2 : moyenne arrondie des avis renseignés. */
export const noteDesAvis = (avis: readonly Pick<AvisFamille, 'avis'>[]): number | null => moyenneArrondie(avis.map((a) => BAREME_AVIS_ARCHITECTURE[a.avis]))

export const NiveauNoteArchitecture = z.enum(['architecte', 'familles'])
export type NiveauNoteArchitecture = z.infer<typeof NiveauNoteArchitecture>

export const NoteArchitecture = z.strictObject({
  /** Note qui compte (critère « évaluation de l'architecture » de la santé), `null` sans aucun niveau rempli. */
  note: NoteSurCinq.nullable(),
  niveau: NiveauNoteArchitecture.nullable(),
  architecte: NoteArchitecte.nullable(),
  familles: z.strictObject({ note: NoteSurCinq, avis: z.array(AvisFamille) }).nullable(),
})
export type NoteArchitecture = z.infer<typeof NoteArchitecture>

/**
 * Note d'architecture (RG-NAR-04) : niveau 2 (avis par famille), sinon niveau 1 (note de l'architecte). Aucune moyenne entre niveaux.
 * Le niveau « règle par règle » est porté par la conformité de l'application (UX-E19).
 */
export const noteArchitecture = (architecture: NotationArchitecture): NoteArchitecture => {
  const noteFamilles = noteDesAvis(architecture.avisFamilles)
  const familles = noteFamilles === null ? null : { note: noteFamilles, avis: architecture.avisFamilles }
  const architecte = architecture.noteArchitecte
  if (familles !== null) return { note: familles.note, niveau: 'familles', architecte, familles }
  return { note: architecte?.note ?? null, niveau: architecte === null ? null : 'architecte', architecte, familles }
}

/** Cibles proposées au niveau 2 (LLD N6-1, N6-2) : les familles du référentiel, puis les règles actives de niveau `principe`. */
export const ciblesAvis = (regles: readonly Pick<Regle, 'id' | 'statut' | 'niveau'>[]): CibleAvis[] => [
  ...FamilleRegle.options,
  ...regles.filter((r) => r.statut === 'active' && r.niveau === NiveauRegle.enum.principe).map((r) => r.id).toSorted(comparerCodes),
]
