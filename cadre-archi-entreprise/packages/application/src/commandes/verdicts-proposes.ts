import { CitationNotation, GraviteNc, MAX_CITATIONS_NOTATION, MAX_VERDICTS, type Regle } from '@cadre/domaine'
import { z } from 'zod'
import { type DepsAssistant } from './appel-assistant.ts'
import { type DepsSources } from './sources-notation.ts'

// Verdicts proposés par l'assistant (UX-E10-F13, LLD docs/lld/UX-E10-F12.md N13-1 à N13-7) : à la demande, sur les règles actives sans
// verdict d'une évaluation au graphe validé ; chaque verdict proposé est retenu ou rejeté par l'architecte.

export type DepsVerdictsProposes = DepsAssistant & DepsSources
export const MAX_REGLES_DEMANDE = 60

const texteNul = (max: number) => z.string().trim().min(1).max(max).nullable()
const VerdictSorti = z.strictObject({
  regle: z.string().max(40),
  statut: z.enum(['conforme', 'ecart', 'a_confirmer']),
  gravite: GraviteNc.nullable(),
  question: texteNul(1000),
  explication: texteNul(2000),
  preuve: z.strictObject({ source: z.string().trim().min(1).max(80), repere: texteNul(80), extrait: z.string().trim().min(1).max(1000) }).nullable(),
  appui: z.string().max(80).nullable(),
})
/** Note d'architecture proposée avec les verdicts (audit M5c) : note de 1 à 5, motif, citations vérifiées comme celles de `noter_application`. */
const ArchitectureSortie = z.strictObject({
  note: z.number().int().min(1).max(5),
  motif: z.string().trim().min(1).max(300),
  citations: z.array(CitationNotation).min(1).max(MAX_CITATIONS_NOTATION),
})
/** Sortie du modèle (`evaluer_regles`) : un verdict par règle (statut, gravité, question, explication, preuve, appui), la note d'architecture. */
export const SortieEvaluerRegles = z.strictObject({ verdicts: z.array(VerdictSorti).max(MAX_VERDICTS), architecture: ArchitectureSortie.nullable().default(null) })
export type SortieEvaluerRegles = z.infer<typeof SortieEvaluerRegles>

/**
 * Schéma de la sortie pour une demande (audit m2) : règle hors liste, en double, appui absent du graphe sont des refus du schéma, donc
 * tracés `sortie_invalide` par `appeler` et rejetés entiers, jamais réparés.
 */
export const sortieEvaluerReglesPour = (attendues: ReadonlySet<string>, cles: ReadonlySet<string>) =>
  SortieEvaluerRegles.superRefine((s, ctx) => {
    const vus = new Set<string>()
    for (const [i, v] of s.verdicts.entries()) {
      if (!attendues.has(v.regle)) ctx.addIssue({ code: 'custom', message: 'regle_inconnue', path: ['verdicts', i, 'regle'] })
      else if (vus.has(v.regle)) ctx.addIssue({ code: 'custom', message: 'regle_en_double', path: ['verdicts', i, 'regle'] })
      if (v.appui !== null && !cles.has(v.appui)) ctx.addIssue({ code: 'custom', message: 'appui_inconnu', path: ['verdicts', i, 'appui'] })
      vus.add(v.regle)
    }
  })

export const CONSIGNE = [
  'Statuts : conforme | ecart | a_confirmer.',
  'Gravité (écart seulement) : mineure | moyenne | majeure.',
  'Question (à confirmer seulement) : la question à poser à l\'équipe.',
  'Appui : clé d\'un élément ou d\'un échange du bloc graphe, ou null.',
  'Architecture : note de 1 à 5 de l\'architecture de l\'application, motif et citations, ou null.',
].join('\n')

export const blocRegles = (regles: readonly Regle[]): string =>
  regles.map((r) => `${r.id} : ${r.titre} (famille ${r.famille}, vérification ${r.verification})\n  critère : ${r.critere}`).join('\n')
