import { z } from 'zod'
import { ClicheId, ExerciceId, IniId, ObjetId } from './id.ts'
import { EtalementExercice, MontantEuros, MontantSigne, RunInitiative, SousEnveloppe, StatutBudget } from './budget.ts'
import { CodeParametre } from './codes.ts'
import { Personne } from './objets/commun.ts'
import { Priorite, Rang } from './priorisation.ts'

// Snapshots de la campagne budgétaire (UX-E04-F04). Un snapshot est un `Cliche` (cliches.ts) dont la section `budget` est renseignée.
// Schémas ici ; les règles RG-SNP-01 à 12 suivent. Aucun import de valeur depuis `objets/` autre que `commun` : pas de cycle avec `objets/decision.ts`.

export const NatureCliche = z.enum(['manuel', 'ouverture_exercice', 'avant_restauration'])
export type NatureCliche = z.infer<typeof NatureCliche>

/** Au-delà de ce nombre de jours, une photo à restaurer est signalée « ancienne » (V4-9). */
export const AGE_ALERTE_JOURS = 7

export const InitiativeSnapshot = z.strictObject({
  id: IniId,
  titre: z.string().trim().min(1).max(300),
  portefeuille: CodeParametre.nullable(),
  priorite: Priorite,
  rang: Rang.nullable(),
  statutBudget: StatutBudget.nullable(),
  sousEnveloppes: z.array(SousEnveloppe).max(20),
  coutTotalAlloue: MontantEuros.nullable(),
  run: RunInitiative.nullable(),
  etalement: EtalementExercice.nullable(),
  /** Montants calculés à l'instant de la photo (F02, arrondis à l'euro) : pour comparer sans recalcul, jamais restaurés. */
  calcule: z.strictObject({ coutTotalDemande: MontantEuros, coutTotalAlloue: MontantEuros, buildExercice: MontantEuros, runExercice: MontantSigne }),
})
export type InitiativeSnapshot = z.infer<typeof InitiativeSnapshot>

export const BudgetCliche = z.strictObject({
  exercice: ExerciceId,
  enveloppe: MontantEuros.nullable(),
  fraisStructure: MontantEuros.nullable(),
  runExistant: MontantEuros.nullable(),
  portefeuilles: z.array(z.strictObject({ portefeuille: CodeParametre, enveloppe: MontantEuros.nullable() })).max(100),
  initiatives: z.array(InitiativeSnapshot).max(5000),
  /** Σ du build de l'exercice des initiatives de la photo, hors `non_retenue` (ligne « Total build 2027 de la campagne »). */
  buildExercice: MontantEuros,
})
export type BudgetCliche = z.infer<typeof BudgetCliche>

export const ChampEcartInitiative = z.enum(['priorite', 'statutBudget', 'coutTotalDemande', 'coutTotalAlloue', 'buildExercice', 'runAnnuel'])
export type ChampEcartInitiative = z.infer<typeof ChampEcartInitiative>

const ValeurEcart = z.union([z.number(), z.string(), z.null()])
export const EcartBudget = z.discriminatedUnion('portee', [
  z.strictObject({ portee: z.literal('exercice'), champ: z.enum(['enveloppe', 'fraisStructure', 'runExistant']), avant: MontantEuros.nullable(), apres: MontantEuros.nullable() }),
  z.strictObject({ portee: z.literal('portefeuille'), portefeuille: CodeParametre, champ: z.literal('enveloppe'), avant: MontantEuros.nullable(), apres: MontantEuros.nullable() }),
  z.strictObject({ portee: z.literal('initiative'), initiative: IniId, titre: z.string().max(300), champ: ChampEcartInitiative, avant: ValeurEcart, apres: ValeurEcart }),
])
export type EcartBudget = z.infer<typeof EcartBudget>

const InitiativeCitee = z.strictObject({ id: IniId, titre: z.string().max(300) })
export const ComparaisonBudget = z.strictObject({
  ecarts: z.array(EcartBudget).max(30_000),
  /** Dans l'état « après », absentes de l'état « avant » : « créée après la photo », laissées en l'état par une restauration. */
  apresLaPhoto: z.array(InitiativeCitee).max(5000),
  /** Dans la photo, plus dans la campagne aujourd'hui (statut budget effacé, chiffrage vidé, supprimée). */
  sortiesDeLaCampagne: z.array(InitiativeCitee).max(5000),
  synthese: z.strictObject({
    enveloppesModifiees: z.number().int().min(0),
    initiativesModifiees: z.number().int().min(0),
    buildExerciceAvant: MontantEuros,
    buildExerciceApres: MontantEuros,
  }),
})
export type ComparaisonBudget = z.infer<typeof ComparaisonBudget>

/** Porté par la décision d'arbitrage budgétaire : le différentiel est copié, la décision se lit sans le cliché. */
export const ArbitrageBudgetaire = z.strictObject({
  exercice: ExerciceId,
  snapshot: ClicheId,
  /** Snapshot de référence (RG-SNP-08) ; nul : premier arbitrage de l'exercice, différentiel vide. */
  depuis: ClicheId.nullable(),
  comparaison: ComparaisonBudget,
})
export type ArbitrageBudgetaire = z.infer<typeof ArbitrageBudgetaire>

export const AlerteRestauration = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('photo_ancienne'), jours: z.number().int().min(0) }),
  z.strictObject({ code: z.literal('modifie_par_d_autres'), nombre: z.number().int().min(1), auteurs: z.array(Personne).max(20), objets: z.array(ObjetId).max(20) }),
])
export type AlerteRestauration = z.infer<typeof AlerteRestauration>
