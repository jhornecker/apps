import { AgregatsCapexOpex, CodeParametre, ConsommationEnveloppe, Exercice, ExerciceId, IniId, MontantsInitiative, Objet, StatutBudget, SyntheseExercice, Trimestre, TrimestreMontants } from '@cadre/domaine'
import { z } from 'zod'

// Extension Budget (UX-E04) : schémas de sortie. Les ETP sont facultatifs : l'application les retire quand l'extension Capacité est inactive.

const Bornes = z.strictObject({ debut: Trimestre, fin: Trimestre })

export const SortieExercices = z.array(z.object({ id: ExerciceId, titre: z.string(), annee: z.number().int(), debutMois: z.number().int(), statut: z.string() }))

/** Chiffres de l'écran « Paramètres » (demandé, capacité en j/h, charge des pools) ; les champs de capacité sont retirés quand l'extension Capacité est inactive. */
export const ComplementsExerciceSortie = z.strictObject({
  reliquatsInitiatives: z.number().int(),
  chargesFixes: z.number(),
  demande: z.number(),
  runNouveau: z.number(),
  portefeuilles: z.record(z.string(), z.strictObject({ demande: z.number(), consommation: ConsommationEnveloppe.nullable(), capaciteJh: z.number().optional(), capaciteJhTrimestre: z.number().optional(), capaciteEuros: z.number().optional() })),
  capacite: z.strictObject({ etp: z.number(), jh: z.number(), jhTrimestre: z.number(), euros: z.number() }).optional(),
  transverses: z.strictObject({
    pourcentage: z.number(), poolEtp: z.number().optional(), chargeEtp: z.number().optional(),
    parFonction: z.record(z.string(), z.strictObject({ chargeEtp: z.number().optional(), depasse: z.boolean().optional() })),
  }),
})

export const SortieLectureExercice = z.object({ exercice: Exercice, empreinte: z.string(), modifiable: z.boolean(), synthese: SyntheseExercice, complements: ComplementsExerciceSortie })

const TrimestreSortie = TrimestreMontants.omit({ chargeInterneEtp: true, transverses: true }).extend({
  chargeInterneEtp: z.number().optional(),
  transverses: z.array(z.strictObject({ code: CodeParametre, jh: z.number(), etp: z.number().optional() })),
})

export const MontantsSortie = MontantsInitiative.extend({ trimestresExercice: z.array(TrimestreSortie).length(4) })

export const ComplementsInitiativeSortie = z.strictObject({
  tj: z.number(), tjTransverse: z.number(), joursProductifsTrimestre: z.number(), accompagnementPct: z.number(),
  composition: z.strictObject({ interne: z.number(), externe: z.number(), accompagnement: z.number(), capex: z.number(), opex: z.number() }),
  partsExercice: z.strictObject({ sousEnveloppes: z.array(z.number()), accompagnement: z.number() }),
  chargeInterne: z.strictObject({ euros: z.number(), jh: z.number() }),
  transverses: z.array(z.strictObject({ code: CodeParametre, pourcentage: z.number(), surcharge: z.boolean(), euros: z.number(), jh: z.number() })),
  transversesAffichees: z.array(z.strictObject({ codes: z.array(CodeParametre), pourcentage: z.number(), surcharge: z.boolean(), euros: z.number(), jh: z.number() })),
  totalTransverses: z.strictObject({ pourcentage: z.number(), euros: z.number(), jh: z.number() }),
  phasage: z.strictObject({
    trimestres: z.array(z.strictObject({ trimestre: Trimestre, dansExercice: z.boolean(), build: z.number(), run: z.number() })),
    parTrimestre: z.number(),
    bornes: z.strictObject({ exercice: Bornes.nullable(), report: Bornes.nullable() }),
  }),
  chargeExercice: z.strictObject({ jh: z.number(), pic: z.strictObject({ jh: z.number(), etp: z.number().optional() }) }),
  droits: z.strictObject({ chiffrer: z.boolean(), statuer: z.boolean() }),
})

export const SortieMontantsInitiative = z.object({ montants: MontantsSortie, empreinte: z.string(), complements: ComplementsInitiativeSortie })

export const SortieMontantsExercice = z.object({
  lignes: z.array(MontantsSortie.extend({ id: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), priorite: z.string().nullable(), rang: z.number().int().nullable() })),
  agregats: z.array(AgregatsCapexOpex),
})

export const SortieStatutBudget = z.object({
  initiative: Objet,
  alertes: z.array(z.strictObject({ code: z.literal('statut_budget_incoherent'), statut: StatutBudget })),
})
