import { z } from 'zod'
import { EvaId } from './id.ts'
import { DateIso } from './temps.ts'
import { echangesEnQuestion, verdictEffectif } from './evaluations.ts'
import {
  AvisFamille, NoteArchitecte, NoteSurCinq,
  type AvisFamilleArchitecture as Avis, type CibleAvis, type NotationArchitecture,
} from './notation-champs.ts'
import type { Evaluation } from './objets/evaluation.ts'
import { FamilleRegle, NiveauRegle, type Regle } from './objets/regle.ts'
import { comparerCodes } from './ordre-ids.ts'

// Note d'architecture à trois niveaux (UX-E10-F06, LLD docs/lld/UX-E10-F06.md) : fonctions pures. La plus fine compte (RG-NAR-04).

/** Barème des avis du niveau 2 (RG-NAR-02) et des verdicts du niveau 3 (RG-NAR-03). */
export const BAREME_AVIS_ARCHITECTURE: Record<Avis, number> = { conforme: 5, ecarts_mineurs: 3, ecart_majeur: 1 }
export const BAREME_VERDICT = { conforme: 5, ecart: 1 } as const

/** Moyenne arrondie (règle de F01 : demi vers le haut), `null` sans valeur. */
const moyenneArrondie = (valeurs: readonly number[]): number | null =>
  valeurs.length === 0 ? null : Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length)

/** Note du niveau 2 : moyenne arrondie des avis renseignés. */
export const noteDesAvis = (avis: readonly Pick<AvisFamille, 'avis'>[]): number | null => moyenneArrondie(avis.map((a) => BAREME_AVIS_ARCHITECTURE[a.avis]))

export const NiveauNoteArchitecture = z.enum(['architecte', 'familles', 'regles'])
export type NiveauNoteArchitecture = z.infer<typeof NiveauNoteArchitecture>

export const NoteArchitecture = z.strictObject({
  /** Note qui compte (critère « évaluation de l'architecture » de la santé), `null` sans aucun niveau rempli. */
  note: NoteSurCinq.nullable(),
  niveau: NiveauNoteArchitecture.nullable(),
  architecte: NoteArchitecte.nullable(),
  familles: z.strictObject({ note: NoteSurCinq, avis: z.array(AvisFamille) }).nullable(),
  regles: z.strictObject({
    note: NoteSurCinq,
    evaluation: EvaId,
    valideeLe: DateIso,
    conformes: z.number().int(),
    ecarts: z.number().int(),
    /** Règles tranchées comptées (LLD N6-3) : conformes + écarts. */
    comptees: z.number().int(),
  }).nullable(),
})
export type NoteArchitecture = z.infer<typeof NoteArchitecture>

type EvaluationRetenue = Pick<Evaluation, 'id' | 'graphe' | 'verdicts' | 'valideeLe'>

/** Note du niveau 3 (RG-NAR-03 ; LLD N6-5) : verdicts effectifs tranchés, conforme = 5, écart = 1 ; `null` sans règle tranchée. */
export const noteDesVerdicts = (evaluation: EvaluationRetenue): NonNullable<NoteArchitecture['regles']> | null => {
  const enQuestion = echangesEnQuestion(evaluation.graphe)
  const statuts = evaluation.verdicts.map((v) => verdictEffectif(v, enQuestion))
  const conformes = statuts.filter((s) => s === 'conforme').length
  const ecarts = statuts.filter((s) => s === 'ecart').length
  const note = moyenneArrondie([...Array<number>(conformes).fill(BAREME_VERDICT.conforme), ...Array<number>(ecarts).fill(BAREME_VERDICT.ecart)])
  if (note === null || evaluation.valideeLe === null) return null
  return { note, evaluation: evaluation.id, valideeLe: evaluation.valideeLe, conformes, ecarts, comptees: conformes + ecarts }
}

/**
 * Note d'architecture (RG-NAR-04) : niveau 3 (dernière évaluation validée, fournie par l'appelant), sinon niveau 2, sinon niveau 1.
 * Aucune moyenne entre niveaux ; les autres niveaux restent rendus.
 */
export const noteArchitecture = (architecture: NotationArchitecture, evaluation: EvaluationRetenue | null): NoteArchitecture => {
  const regles = evaluation === null ? null : noteDesVerdicts(evaluation)
  const noteFamilles = noteDesAvis(architecture.avisFamilles)
  const familles = noteFamilles === null ? null : { note: noteFamilles, avis: architecture.avisFamilles }
  const architecte = architecture.noteArchitecte
  if (regles !== null) return { note: regles.note, niveau: 'regles', architecte, familles, regles }
  if (familles !== null) return { note: familles.note, niveau: 'familles', architecte, familles, regles }
  return { note: architecte?.note ?? null, niveau: architecte === null ? null : 'architecte', architecte, familles, regles }
}

export const ComptesFamille = z.strictObject({
  famille: FamilleRegle,
  conformes: z.number().int(),
  ecarts: z.number().int(),
  aConfirmer: z.number().int(),
  nonApplicables: z.number().int(),
})
export type ComptesFamille = z.infer<typeof ComptesFamille>

/** Rappel du niveau 3 par famille (RG-NAR-06) : calculé, jamais saisi ; seules les familles qui ont un verdict figurent. */
export const comptesParFamille = (evaluation: Pick<Evaluation, 'graphe' | 'verdicts'>, regles: readonly Pick<Regle, 'id' | 'famille'>[]): ComptesFamille[] => {
  const famille = new Map(regles.map((r) => [r.id as string, r.famille]))
  const enQuestion = echangesEnQuestion(evaluation.graphe)
  const comptes = new Map<string, ComptesFamille>()
  for (const v of evaluation.verdicts) {
    const f = famille.get(v.regle)
    if (f === undefined) continue
    const c = comptes.get(f) ?? { famille: f, conformes: 0, ecarts: 0, aConfirmer: 0, nonApplicables: 0 }
    const s = verdictEffectif(v, enQuestion)
    if (s === 'conforme') c.conformes++
    else if (s === 'ecart') c.ecarts++
    else if (s === 'a_confirmer') c.aConfirmer++
    else c.nonApplicables++
    comptes.set(f, c)
  }
  return FamilleRegle.options.flatMap((f) => comptes.get(f) ?? [])
}

/** Cibles proposées au niveau 2 (LLD N6-1, N6-2) : les familles du référentiel, puis les règles actives de niveau `principe`. */
export const ciblesAvis = (regles: readonly Pick<Regle, 'id' | 'statut' | 'niveau'>[]): CibleAvis[] => [
  ...FamilleRegle.options,
  ...regles.filter((r) => r.statut === 'active' && r.niveau === NiveauRegle.enum.principe).map((r) => r.id).toSorted(comparerCodes),
]
