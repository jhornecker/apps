import { AgregatsCapexOpex, CodeParametre, Exercice, ExerciceId, IniId, MontantsInitiative, Objet, StatutBudget, SyntheseExercice, TrimestreMontants } from '@cadre/domaine'
import { z } from 'zod'

// Extension Budget (UX-E04) : schémas de sortie. Les ETP sont facultatifs : l'application les retire quand l'extension Capacité est inactive.

export const SortieExercices = z.array(z.object({ id: ExerciceId, titre: z.string(), annee: z.number().int(), debutMois: z.number().int(), statut: z.string() }))

export const SortieLectureExercice = z.object({ exercice: Exercice, empreinte: z.string(), synthese: SyntheseExercice })

const TrimestreSortie = TrimestreMontants.omit({ chargeInterneEtp: true, transverses: true }).extend({
  chargeInterneEtp: z.number().optional(),
  transverses: z.array(z.strictObject({ code: CodeParametre, jh: z.number(), etp: z.number().optional() })),
})

export const MontantsSortie = MontantsInitiative.extend({ trimestresExercice: z.array(TrimestreSortie).length(4) })

export const SortieMontantsInitiative = z.object({ montants: MontantsSortie, empreinte: z.string() })

export const SortieMontantsExercice = z.object({
  lignes: z.array(MontantsSortie.extend({ id: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), priorite: z.string().nullable(), rang: z.number().int().nullable() })),
  agregats: z.array(AgregatsCapexOpex),
})

export const SortieStatutBudget = z.object({
  initiative: Objet,
  alertes: z.array(z.strictObject({ code: z.literal('statut_budget_incoherent'), statut: StatutBudget })),
})
