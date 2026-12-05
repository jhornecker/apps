import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId, IniId } from './id.ts'
import { MontantEuros, MontantSigne, Pourcentage, StatutBudget, Tj } from './budget.ts'
import { CapaciteTrimestreCampagne } from './budget-campagne.ts'
import { Trimestre } from './consolidation.ts'
import { Priorite } from './priorisation.ts'
import { DureeTrimestres } from './temps.ts'

// Grille d'arbitrage de la campagne (UX-E04-F05) : critères, lignes, blocs, alertes, RG-ARB-01 à 14.
// Fonctions pures et déterministes, montants en euros non arrondis (l'arrondi est fait en sortie de requête).

export const OrdreGrille = z.enum(['construction', 'arbitrage'])
export type OrdreGrille = z.infer<typeof OrdreGrille>
export const AffichageGrille = z.enum(['classique', 'portefeuille'])
export type AffichageGrille = z.infer<typeof AffichageGrille>
/** Filtre de priorité : P3 tient lieu de « non triée » ; « non retenue » est un statut budget, pas une priorité (V5-5). */
export const FiltrePriorite = z.enum(['p1', 'p2', 'p3', 'non_retenue'])
export type FiltrePriorite = z.infer<typeof FiltrePriorite>
export const FiltrePlanification = z.enum(['datees', 'a_placer'])
export type FiltrePlanification = z.infer<typeof FiltrePlanification>
export const ColonneTriGrille = z.enum(['initiative', 'titre', 'portefeuille', 'priorite', 'demarrage', 'duree', 'build', 'total', 'coutTotal', 'report'])
export type ColonneTriGrille = z.infer<typeof ColonneTriGrille>
export const TriGrille = z.strictObject({ colonne: ColonneTriGrille, sens: z.enum(['asc', 'desc']) })
export type TriGrille = z.infer<typeof TriGrille>

export const CriteresGrille = z.strictObject({
  affichage: AffichageGrille.default('classique'),
  ordre: OrdreGrille.default('construction'),
  tri: TriGrille.nullable().default(null),
  portefeuille: CodeParametre.nullable().default(null),
  /** Vide : toutes. */
  priorites: z.array(FiltrePriorite).max(4).default([]),
  planification: FiltrePlanification.nullable().default(null),
})
export type CriteresGrille = z.infer<typeof CriteresGrille>

export const AlerteLigne = z.enum(['p1_non_qualifiee', 'datee_sans_p1', 'dependance_non_tenue', 'lots_sur_non_retenue'])
export type AlerteLigne = z.infer<typeof AlerteLigne>
export const NatureReference = z.enum(['disponible', 'enveloppe', 'reserve'])
export type NatureReference = z.infer<typeof NatureReference>

export const LigneGrille = z.strictObject({
  initiative: IniId,
  titre: z.string(),
  portefeuille: CodeParametre.nullable(),
  /** Empreinte de l'initiative (contrôle de concurrence des écritures). */
  empreinte: z.string(),
  reliquat: z.boolean(),
  retenue: z.boolean(),
  priorite: Priorite,
  rang: z.number().int().positive().nullable(),
  statutBudget: StatutBudget,
  datee: z.boolean(),
  demarrage: Trimestre.nullable(),
  /** Début effectif d'une initiative non datée (trimestre souhaité). */
  souhaite: Trimestre.nullable(),
  dureeReference: DureeTrimestres,
  dureeEffective: DureeTrimestres,
  etalee: z.boolean(),
  buildExercice: MontantEuros,
  buildNominal: MontantEuros,
  runExercice: MontantSigne,
  totalExercice: MontantSigne,
  /** Nul : hors cumul (reliquat, non retenue). */
  cumul: MontantSigne.nullable(),
  coutTotalDemande: MontantEuros,
  coutTotalAlloue: MontantEuros,
  reduction: z.strictObject({ montant: MontantEuros, pct: Pourcentage }).nullable(),
  partAnterieure: MontantEuros,
  report: MontantEuros,
  dependancesNonTenues: z.array(IniId),
  alertes: z.array(AlerteLigne),
  modifieeDepuisSnapshot: z.boolean(),
  modifiable: z.strictObject({ priorite: z.boolean(), planification: z.boolean(), statut: z.boolean() }),
})
export type LigneGrille = z.infer<typeof LigneGrille>

export const Flottaison = z.strictObject({ avant: IniId, cumul: MontantSigne, provisoire: z.boolean() })
export type Flottaison = z.infer<typeof Flottaison>

/** Charge de l'exercice d'un portefeuille (reliquats compris) : interne, externe, accompagnement, run. */
export const ChargePortefeuille = z.strictObject({
  interneEuros: MontantEuros,
  interneJh: z.number(),
  externeEuros: MontantEuros,
  accompagnementEuros: MontantEuros,
  accompagnementJh: z.number(),
  run: MontantSigne,
  tj: Tj,
})
export type ChargePortefeuille = z.infer<typeof ChargePortefeuille>

/** Les deux lignes d'en-tête d'un portefeuille en affichage par portefeuille. */
export const EntetePortefeuille = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: MontantEuros.nullable(),
  surReserve: z.boolean(),
  reference: MontantSigne.nullable(),
  total: MontantEuros,
  ecart: MontantSigne.nullable(),
  report: MontantEuros,
  provisoire: MontantEuros,
  charge: ChargePortefeuille,
  /** Nul si l'extension Capacité est inactive (V5-11). */
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
})
export type EntetePortefeuille = z.infer<typeof EntetePortefeuille>

export const BlocGrille = z.strictObject({
  /** Nul : affichage classique, ou les initiatives sans portefeuille. */
  portefeuille: CodeParametre.nullable(),
  reference: z.strictObject({ nature: NatureReference, montant: MontantSigne.nullable() }),
  /** Affichage par portefeuille seulement. */
  entete: EntetePortefeuille.nullable(),
  lignes: z.array(LigneGrille),
  flottaison: Flottaison.nullable(),
})
export type BlocGrille = z.infer<typeof BlocGrille>

export const AlertesGrille = z.strictObject({
  /** P1 retenues hors reliquats. */
  p1: z.number().int(),
  /** Dépassés seulement. */
  plafonds: z.array(z.strictObject({ portefeuille: CodeParametre, p1: z.number().int(), plafond: z.number().int() })),
  p1NonQualifiees: z.array(IniId),
  dateesSansP1: z.array(IniId),
  dependancesNonTenues: z.array(IniId),
  aPlacerPriorisees: z.array(IniId),
  lotsSurNonRetenue: z.array(IniId),
})
export type AlertesGrille = z.infer<typeof AlertesGrille>

export const GrilleArbitrage = z.strictObject({
  exercice: ExerciceId,
  trimestres: z.array(Trimestre).length(4),
  criteres: CriteresGrille,
  blocs: z.array(BlocGrille),
  alertes: AlertesGrille,
  compteurs: z.strictObject({ affichees: z.number().int(), total: z.number().int() }),
  options: z.strictObject({ portefeuilles: z.array(CodeParametre), demarrages: z.array(Trimestre), durees: z.array(DureeTrimestres) }),
  droits: z.strictObject({ arbitrer: z.boolean(), statuer: z.boolean() }),
})
export type GrilleArbitrage = z.infer<typeof GrilleArbitrage>
