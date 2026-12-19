import { z } from 'zod'
import { DecisionId, ExerciceId, InstanceId, IniId, OptionId } from '../id.ts'
import { EcartBudgetDemande, PerimetreRevue } from '../revues-engagement.ts'
import { ArbitrageBudgetaire } from '../budget-snapshots.ts'
import { IssueDecision } from '../liens.ts'
import { CodeParametre } from '../portefeuilles.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, CheminPieceJointe, Personne, PersonneDesignee, UrlHttps } from './commun.ts'
import { TypeInstance } from './instance.ts'

/**
 * Types de décision du registre (spec-roadmap › Registre des décisions et instances). Le champ s'appelle `typeDecision` : `type`
 * est le discriminant de l'union des objets (ADR projet « ID, statuts et séances »). `adr` n'existe qu'avec l'extension Architecture.
 */
export const TypeDecision = z.enum(['arbitrage', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire'])
export type TypeDecision = z.infer<typeof TypeDecision>

/** Cycle : brouillon → soumise → acceptee | rejetee ; remplacee ; `depreciee` est héritée du MVP (ADR projet). */
export const StatutDecision = z.enum(['brouillon', 'soumise', 'acceptee', 'rejetee', 'remplacee', 'depreciee'])
export type StatutDecision = z.infer<typeof StatutDecision>

/** Plafond d'un motif ou d'un libellé de tâche, en caractères. */
export const MOTIF_MAX = 4000

/**
 * Trace d'un changement d'état ou d'une décision : qui, quand, de quel statut à quel statut, dans quelle séance
 * (`null` : **hors séance**), avec le **motif**. Ajoutée à chaque transition, jamais modifiée ni retirée.
 */
export const EvenementDecision = z.strictObject({
  date: DateIso,
  auteur: Personne,
  /** `issue` : décision (en séance ou hors séance) ; `transition` : changement d'état sans décision (soumission, retour en brouillon, dépréciation, remplacement). */
  nature: z.enum(['issue', 'transition']),
  issue: IssueDecision.nullable().default(null),
  de: StatutDecision,
  vers: StatutDecision,
  /** Séance (instance) concernée ; le champ garde son nom du MVP (`revue`). */
  revue: InstanceId.nullable().default(null),
  motif: z.string().trim().max(MOTIF_MAX).default(''),
  /** « Rendue par X pour Y » (UX-E29, Q2) : le décideur au nom duquel l'animateur de la séance a rendu la décision ; nul quand l'auteur est le décideur. */
  pour: PersonneDesignee.nullable().default(null),
})
export type EvenementDecision = z.infer<typeof EvenementDecision>

export const StatutTache = z.enum(['todo', 'abandonnee', 'done'])
export type StatutTache = z.infer<typeof StatutTache>

/**
 * Tâche d'instruction complémentaire : posée quand une décision est reportée ou qu'un complément est demandé, ou à tout moment
 * (hors séance). Identifiée dans la décision (`T-01`…) et rattachée à son origine : la séance et l'issue qui l'ont fait naître,
 * ou rien (`revue: null` : hors séance). Une tâche abandonnée dit pourquoi ; on ne supprime pas, on abandonne.
 */
export const TacheDecision = z.strictObject({
  id: z.string().regex(/^T-\d{2,}$/),
  libelle: z.string().trim().min(1).max(MOTIF_MAX),
  responsable: PersonneDesignee,
  echeance: DateIso,
  statut: StatutTache.default('todo'),
  revue: InstanceId.nullable().default(null),
  issue: IssueDecision.nullable().default(null),
  creeLe: DateIso,
  creePar: Personne,
  clotureLe: DateIso.nullable().default(null),
  cloturePar: Personne.nullable().default(null),
  /** Motif d'abandon (obligatoire pour abandonner). */
  motif: z.string().trim().max(MOTIF_MAX).default(''),
})
export type TacheDecision = z.infer<typeof TacheDecision>

/** Nature de l'écart qui a fait proposer un arbitrage (L4-E07-F02). */
export const NatureEcart = z.enum(['dependance_non_tenue', 'adherence_conflit'])
export type NatureEcart = z.infer<typeof NatureEcart>

/** Options d'arbitrage, **calculées par du code** (`optionsArbitrage`), jamais par l'IA. */
export const CodeOptionArbitrage = z.enum(['decaler', 'avancer', 'decouper', 'abandonner', 'assumer'])
export type CodeOptionArbitrage = z.infer<typeof CodeOptionArbitrage>

export const OptionArbitrage = z.strictObject({
  code: CodeOptionArbitrage,
  /** Initiative concernée (nulle pour « assumer », qui accepte l'écart). */
  initiative: IniId.nullable().default(null),
  /** Durée du décalage, en jours, quand l'écart est connu. */
  jours: z.number().int().min(1).nullable().default(null),
})
export type OptionArbitrage = z.infer<typeof OptionArbitrage>

/** Contexte d'un arbitrage proposé depuis une alerte : nature, écart, options calculées. */
export const ContexteArbitrage = z.strictObject({
  nature: NatureEcart,
  ecartJours: z.number().int().min(1).nullable().default(null),
  options: z.array(OptionArbitrage).default([]),
})
export type ContexteArbitrage = z.infer<typeof ContexteArbitrage>

/** Ce que demande une option d'une décision de revue : un périmètre et un écart au budget validé à ce jour (RG-REV-34). */
export const DemandeOption = z.strictObject({
  perimetre: PerimetreRevue,
  ecart: EcartBudgetDemande,
})
export type DemandeOption = z.infer<typeof DemandeOption>

/** Nombre maximal d'options d'une décision (RG-REV-32). */
export const OPTIONS_MAX = 8

/** Ce qu'une option fait, de façon que le code puisse le calculer et l'appliquer (UX-E29, LLD geste-decision-serveur § 2.1). `libre` : option en texte, sans effet automatique. */
export const CodeEffetOption = z.enum(['decaler', 'avancer', 'decouper', 'abandonner', 'assumer', 'libre', 'accorder', 'accorder_partiel'])
export type CodeEffetOption = z.infer<typeof CodeEffetOption>

export const EffetOption = z.strictObject({
  code: CodeEffetOption,
  /** Initiative concernée ; nulle pour `assumer` et `libre`. */
  initiative: IniId.nullable().default(null),
  /** Durée de l'écart à absorber, en jours, quand elle est connue. */
  jours: z.number().int().min(1).max(100_000).nullable().default(null),
  /** Décalage ou avance, en trimestres (de 1 à 8) ; nul : arrondi supérieur de `jours` / 91. */
  trimestres: z.number().int().min(1).max(8).nullable().default(null),
  /** `accorder` (UX-E36, UX-E39) : montant demandé et sa part capex ; l'opex est le reste. Nuls pour les autres effets, et pour `accorder_partiel` (le montant est fixé au rendu). */
  montant: z.number().int().min(1).max(1_000_000_000_000).nullable().optional(),
  capex: z.number().int().min(0).max(1_000_000_000_000).nullable().optional(),
})
export type EffetOption = z.infer<typeof EffetOption>

/** Qui a proposé l'option : une personne, l'assistant, ou le calcul d'un arbitrage (trace, jamais un droit). */
export const OrigineOption = z.enum(['personne', 'assistant', 'calcul'])
export type OrigineOption = z.infer<typeof OrigineOption>

/** Option d'une décision (§ 8.1) : `demande` nulle pour une option d'ADR, d'arbitrage ou d'avis (RG-REV-35). */
export const OptionDecision = z.strictObject({
  id: OptionId,
  titre: z.string().trim().min(1).max(120),
  resume: z.string().trim().max(300).default(''),
  recommandee: z.boolean().default(false),
  demande: DemandeOption.nullable().default(null),
  /** Effet structuré (UX-E29) ; nul : option en texte seul. */
  effet: EffetOption.nullable().default(null),
  /** « Ce qu'on accepte » avec cette option (300 caractères). */
  accepte: z.string().trim().max(300).default(''),
  origine: OrigineOption.default('personne'),
})
export type OptionDecision = z.infer<typeof OptionDecision>

/** Option retenue à la décision : une option, ou `aucune` ; nulle tant que la décision n'est pas rendue. */
export const OptionRetenueDecision = z.union([OptionId, z.literal('aucune')])
export type OptionRetenueDecision = z.infer<typeof OptionRetenueDecision>

/** Document lié à la décision (§ 8.2) : un lien https, ou une pièce déjà jointe à la décision ; avec qui l'a posé et quand. */
export const DocumentDecision = z.discriminatedUnion('nature', [
  z.strictObject({ nature: z.literal('lien'), url: UrlHttps, libelle: z.string().trim().min(1).max(200), par: Personne, le: DateIso }),
  z.strictObject({ nature: z.literal('fichier'), chemin: CheminPieceJointe, par: Personne, le: DateIso }),
])
export type DocumentDecision = z.infer<typeof DocumentDecision>

/** Ce que le code a vraiment écrit au rendu de la décision, et ce qui a été décoché (UX-E29, LLD § 2.7). */
export const ApplicationDecision = z.strictObject({
  le: DateIso,
  lignes: z.array(z.strictObject({ cle: z.string().max(60), objet: z.string().max(40), avant: z.string().max(80).nullable().default(null), apres: z.string().max(80).nullable().default(null) })).max(40),
  retirees: z.array(z.string().max(60)).max(40).default([]),
})
export type ApplicationDecision = z.infer<typeof ApplicationDecision>

/** Critère libre d'une décision unique (UX-E36, LLD § 2.6) : un libellé et une valeur par option ; vide = « À renseigner ». */
export const CritereId = z.string().regex(/^C\d{1,3}$/)
export type CritereId = z.infer<typeof CritereId>
export const OrigineCritere = z.enum(['personne', 'assistant', 'document'])
export type OrigineCritere = z.infer<typeof OrigineCritere>
/** Clé réservée à la colonne « Aujourd'hui » du tableau des options : la situation actuelle, saisie comme une option (17 déc.). */
export const CRITERE_AUJOURDHUI = 'AUJ'
/** Longueur maximale de la valeur d'un critère (zone de texte sur plusieurs lignes). */
export const VALEUR_CRITERE_MAX = 600
export const CritereDecision = z.strictObject({
  id: CritereId,
  libelle: z.string().trim().min(1).max(80),
  origine: OrigineCritere.default('personne'),
  valeurs: z.record(z.string().regex(/^(O[1-9]\d{0,3}|AUJ)$/), z.string().trim().max(VALEUR_CRITERE_MAX)).default({}),
})
export type CritereDecision = z.infer<typeof CritereDecision>
/** Nombre maximal de critères d'une décision (`adr` et `arbitrage`). */
export const CRITERES_MAX = 12
/** Types de décision qui portent des critères libres et le formulaire unique. */
export const TYPES_A_CRITERES: readonly string[] = ['adr', 'arbitrage']

/** Motif d'une demande budgétaire (UX-E39) : le budget d'un exercice, ou la rallonge d'un dépassement (UX-E36). */
export const MotifDemande = z.enum(['exercice', 'rallonge'])
export type MotifDemande = z.infer<typeof MotifDemande>

/** Sens d'une demande : hausse ou baisse du budget (coût alloué) de l'initiative (Q1, 17 décembre). */
export const SensDemande = z.enum(['hausse', 'baisse'])
export type SensDemande = z.infer<typeof SensDemande>

/**
 * Situation figée à la demande, pour la séance (le budget et l'atterrissage bougent ensuite). `budget` : coût alloué à la demande, avec sa part CAPEX et sa part OPEX
 * quand elles sont connues ; `atterrissage` et `ecart` : rallonge seulement (nuls pour une demande d'exercice).
 */
export const SituationDemande = z.strictObject({
  budget: z.number().int().min(0),
  budgetCapex: z.number().int().min(0).nullable().default(null),
  budgetOpex: z.number().int().min(0).nullable().default(null),
  atterrissage: z.number().int().min(0).nullable().default(null),
  ecart: z.number().int().nullable().default(null),
})
export type SituationDemande = z.infer<typeof SituationDemande>

const MontantDemande = z.number().int().min(0).max(1_000_000_000_000)

/** Part accordée par la séance (posée par le code au rendu). */
export const AccordDemande = z.strictObject({ montant: MontantDemande, capex: MontantDemande, opex: MontantDemande })
export type AccordDemande = z.infer<typeof AccordDemande>

/**
 * Demande budgétaire posée sur une décision `arbitrage` du comité d'investissement (UX-E39, LLD demandes-budgetaires § 2.1) ; la rallonge (UX-E36) en est un cas.
 * `capex + opex = montant`. `exercice` : nul tant qu'aucun exercice budgétaire n'existe (le module marche sans) ou à saisir après la conversion d'une ancienne rallonge.
 */
export const DemandeBudgetaire = z.strictObject({
  motif: MotifDemande,
  sens: SensDemande.default('hausse'),
  initiative: IniId,
  exercice: ExerciceId.nullable().default(null),
  montant: z.number().int().min(1).max(1_000_000_000_000),
  capex: MontantDemande,
  opex: MontantDemande,
  justification: z.string().trim().min(1).max(2000),
  situation: SituationDemande,
  demandeLe: DateIso,
  demandePar: Personne,
  /** Posé par le code au rendu (accordée ou accordée partiellement) ; nul avant et si refusée. */
  accorde: AccordDemande.nullable().default(null),
}).superRefine((r, ctx) => {
  if (r.capex + r.opex !== r.montant) ctx.addIssue({ code: 'custom', path: ['opex'], message: 'capex_opex_incoherent' })
  if (r.motif === 'rallonge' && r.sens !== 'hausse') ctx.addIssue({ code: 'custom', path: ['sens'], message: 'rallonge_en_hausse' })
  if (r.accorde !== null) {
    if (r.accorde.capex + r.accorde.opex !== r.accorde.montant) ctx.addIssue({ code: 'custom', path: ['accorde'], message: 'capex_opex_incoherent' })
    if (r.accorde.capex > r.capex || r.accorde.opex > r.opex) ctx.addIssue({ code: 'custom', path: ['accorde'], message: 'accorde_hors_demande' })
  }
})
export type DemandeBudgetaire = z.infer<typeof DemandeBudgetaire>

/** Nature affichée d'une demande, calculée (jamais stockée) : `capex`, `opex`, ou `capex_opex` quand les deux parts sont non nulles. */
export const natureDemande = (d: Pick<DemandeBudgetaire, 'capex' | 'opex'>): 'capex' | 'opex' | 'capex_opex' => (d.capex > 0 && d.opex > 0 ? 'capex_opex' : d.opex > 0 ? 'opex' : 'capex')

export const Decision = z.strictObject({
  id: DecisionId,
  type: z.literal('decision'),
  typeDecision: TypeDecision,
  statut: StatutDecision,
  /** Personne désignée (texte libre ou référence d'annuaire, TECH-E02-F09) qui préside ou a tranché ; nul : « décideur à désigner » (informatif, le droit de rendre reste le rôle décideur). */
  decideur: PersonneDesignee.nullable().default(null),
  /** Instance qui prend la décision ; nul : l'instance par défaut du type de décision (`instanceParDefaut`). */
  typeInstance: TypeInstance.nullable().default(null),
  /** Portefeuille concerné (code paramétré, jamais refusé : un code inconnu est signalé). */
  portefeuille: CodeParametre.nullable().default(null),
  dateDecision: DateIso.nullable().default(null),
  /** `assistant` si le brouillon vient de l'IA ; la trace du modèle et du prompt est dans l'historique. */
  generePar: z.literal('assistant').nullable().default(null),
  validePar: Personne.nullable().default(null),
  /** Traçabilité : chaque issue et chaque transition, avec son motif, sa séance (ou hors séance) et son auteur. */
  trace: z.array(EvenementDecision).default([]),
  /** Tâches d'instruction complémentaire (todo, abandonnée, done). */
  taches: z.array(TacheDecision).default([]),
  /** Écart et options calculées d'un arbitrage proposé depuis une alerte (nul sinon). */
  arbitrage: ContexteArbitrage.nullable().default(null),
  /** Différentiel d'un snapshot acté (type `arbitrage_budgetaire` seulement, RG-SNP-09) ; nul sinon, omis du fichier (UX-E04-F04). */
  arbitrageBudgetaire: ArbitrageBudgetaire.nullable().default(null),
  /** Options de la décision (0 à 8, vide par défaut) ; ids `O1`… jamais réutilisés (`compteurOptions`, jamais décrémenté). */
  options: z.array(OptionDecision).max(OPTIONS_MAX).default([]),
  compteurOptions: z.number().int().min(0).default(0),
  /** Posée par le code quand la décision est rendue ; nulle avant. */
  optionRetenue: OptionRetenueDecision.nullable().default(null),
  /** Un seul document lié à la décision ; nul par défaut. */
  document: DocumentDecision.nullable().default(null),
  /** Posée par `rendreDecision` ; nulle avant et pour une décision rendue autrement. */
  application: ApplicationDecision.nullable().default(null),
  /** Demande budgétaire (UX-E39, clé budget ; la rallonge UX-E36 en est un cas) ; nulle sauf pour une décision créée par `demanderBudget` ou `demanderRallonge`. */
  demandeBudgetaire: DemandeBudgetaire.nullable().default(null),
  /** Critères libres (UX-E36) ; `adr` et `arbitrage` seulement ; ids `C1`… jamais réutilisés (`compteurCriteres`). */
  criteres: z.array(CritereDecision).max(CRITERES_MAX).default([]),
  compteurCriteres: z.number().int().min(0).default(0),
  ...champsCommuns,
}).superRefine((d, ctx) => {
  if (d.criteres.length > 0 && !TYPES_A_CRITERES.includes(d.typeDecision)) ctx.addIssue({ code: 'custom', path: ['criteres'], message: 'criteres_type_non_admis' })
  if (d.demandeBudgetaire !== null && (d.typeDecision !== 'arbitrage' || d.typeInstance !== 'comite_investissement')) ctx.addIssue({ code: 'custom', path: ['demandeBudgetaire'], message: 'demande_hors_comite_investissement' })
  if ((d.arbitrageBudgetaire !== null) !== (d.typeDecision === 'arbitrage_budgetaire')) ctx.addIssue({ code: 'custom', path: ['arbitrageBudgetaire'], message: 'arbitrage_budgetaire_incoherent' })
})
export type Decision = z.infer<typeof Decision>
