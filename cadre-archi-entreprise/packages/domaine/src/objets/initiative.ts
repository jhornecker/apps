import { z } from 'zod'
import { DecisionId, IdeId, IniId } from '../id.ts'
import { DateIso, DateSouhaitee, DureeTrimestres, Echeance, Trimestre } from '../temps.ts'
import { CodeParametre } from '../portefeuilles.ts'
import { LotInitiative } from '../lots.ts'
import { champsMisesEnProduction } from '../mises-en-production.ts'
import { champsValidation } from '../validation.ts'
import { TraceSaisie } from './commun.ts'
import { REVUES_MAX, RevueEngagement } from '../revues-engagement.ts'
import { champsCapaciteInitiative } from '../capacite.ts'
import { champsBudgetInitiative, RunInitiative, SousEnveloppe } from '../budget.ts'
import { Lien } from '../liens.ts'
import { Priorite, Wsjf } from '../priorisation.ts'
import { champsCommuns, CheminPieceJointe, Personne, PersonneDesignee } from './commun.ts'

export const StatutInitiative = z.enum([
  'brouillon',
  'en_qualification',
  'en_instruction',
  'en_arbitrage',
  'decidee',
  'en_realisation',
  'cloturee',
  'abandonnee',
])
export const CategorieInitiative = z.enum(['nouveau_produit', 'evolution', 'remplacement', 'tactique'])
export const ClassementInitiative = z.enum(['cible', 'transitoire', 'tactique', 'hors_trajectoire'])
/** `cadre` : réponse proposée d'après ce que Cadre sait déjà (fiche, liens), sans document (UX-E32). */
export const SourceReponse = z.enum(['edb', 'etude_opportunite', 'saisie', 'cadre'])
/** Passage cité à l'appui d'une réponse proposée : nom du document et extrait vérifié par le code. */
export const CitationReponse = z.strictObject({ source: z.string().trim().min(1).max(120), extrait: z.string().trim().min(1).max(600) })
export const NatureValeur = z.enum([
  'gain_financier',
  'cout_evite',
  'risque_reduit',
  'reglementaire',
  'productivite',
  'croissance',
  'qualitatif',
])

/** Les dix questions de qualification, dans l'ordre de la spec. */
export const QUESTIONS_QUALIFICATION = [
  'enjeu',
  'sponsor',
  'nature',
  'perimetre',
  'donnees',
  'utilisateurs',
  'realisation',
  'integrations',
  'contraintes',
  'dureeDeVie',
] as const
export type QuestionQualification = (typeof QUESTIONS_QUALIFICATION)[number]

/** Une réponse garde sa source ; elle ne compte pour la complétude que si elle est validée par un humain. */
export const Reponse = z.strictObject({
  reponse: z.string().trim().min(1).nullable().default(null),
  source: SourceReponse.optional(),
  valide: z.boolean().default(false),
  /** UX-E32 : posée par le code quand la réponse est validée ; `assistant` seulement si le texte validé est celui qui était proposé. */
  trace: TraceSaisie.nullable().default(null),
  /** UX-E32 : passage cité d'une réponse proposée ; gardé après la validation. */
  citation: CitationReponse.nullable().default(null),
})
export type Reponse = z.infer<typeof Reponse>

const vide = Reponse.prefault({})
export const Qualification = z
  .strictObject({
    enjeu: vide,
    sponsor: vide,
    nature: vide,
    perimetre: vide,
    donnees: vide,
    utilisateurs: vide,
    realisation: vide,
    integrations: vide,
    contraintes: vide,
    dureeDeVie: vide,
  })
  .prefault({})
export type Qualification = z.infer<typeof Qualification>

const montant = z.number().int().min(0)

/**
 * ROI sous toute forme : coût, nature de la valeur et valeur attendue.
 * UX-E20-F07 : `cout` est **obsolète** (le budget fait foi : sous-enveloppes et run, `coutsInitiative`). Plus aucun lecteur hors `validation.ts` ; la migration
 * `calendrierInitiative` le vide dans les fichiers. Il sera retiré du schéma avec ses trois derniers lecteurs, réservés à UX-E21 (LLD § 4).
 */
export const Valeur = z.strictObject({
  cout: z
    .strictObject({
      build: montant,
      runAnnuel: montant,
      devise: z.string().regex(/^[A-Z]{3}$/),
    })
    .nullable()
    .default(null),
  nature: z.array(NatureValeur).default([]),
  valeurAttendue: z.string().trim().min(1).nullable().default(null),
  horizonMois: z.number().int().min(1).nullable().default(null),
})
export type Valeur = z.infer<typeof Valeur>

/** Budget de l'initiative qui reste, noté avant une fusion qui a pris celui de l'autre (UX-E24) : de quoi le remettre à l'annulation. */
export const BudgetRepris = z.strictObject({ sousEnveloppes: z.array(SousEnveloppe).max(20), run: RunInitiative.nullable() })
export type BudgetRepris = z.infer<typeof BudgetRepris>
/** Dates de l'initiative qui reste, notées avant une fusion qui a pris celles de l'autre (UX-E24). */
export const DatesReprises = z.strictObject({ demarrage: Trimestre.nullable(), dureeTrimestres: DureeTrimestres.nullable(), dateSouhaitee: DateSouhaitee.nullable() })
export type DatesReprises = z.infer<typeof DatesReprises>

/** Fusion (UX-E24, LLD rapprochement-doublons § 2.3) : posée sur l'initiative absorbée, avec tout ce qui a été repris dans celle qui reste. */
export const FusionInitiative = z.strictObject({
  dans: IniId,
  par: Personne,
  le: DateIso,
  /** L'arbitrage « Abandon de … (doublon avec …) » créé par l'abandon. */
  decision: DecisionId,
  reprise: z.strictObject({
    liens: z.array(Lien).max(200),
    tags: z.array(z.string()).max(100),
    piecesJointes: z.array(CheminPieceJointe).max(100),
    decisions: z.array(DecisionId).max(200),
    budgetAvant: BudgetRepris.nullable(),
    datesAvant: DatesReprises.nullable(),
  }),
})
export type FusionInitiative = z.infer<typeof FusionInitiative>

export const Initiative = z.strictObject({
  id: IniId,
  type: z.literal('initiative'),
  statut: StatutInitiative,
  categorie: CategorieInitiative,
  classement: ClassementInitiative.nullable().default(null),
  /** Obligatoire quand le classement est `transitoire` (règle de cohérence, voir `coherence.ts`). */
  classementEcheance: Echeance.nullable().default(null),
  sponsor: z.string().trim().min(1).nullable().default(null),
  porteur: PersonneDesignee.nullable().default(null),
  /** Portefeuille (code du paramétrage) : un seul. Nul tant que l'initiative est « à rattacher » (jamais bloquant). */
  portefeuille: CodeParametre.nullable().default(null),
  /** Équipe affectée (code du référentiel des équipes) ; ses lots en héritent, un lot peut la remplacer. Omise du fichier tant que nulle. */
  equipe: CodeParametre.nullable().default(null),
  /** Origine (code du paramétrage) : une seule. */
  origine: CodeParametre.nullable().default(null),
  /** Trimestre demandé (`2027-T3`), avant tout arbitrage. */
  dateSouhaitee: DateSouhaitee.nullable().default(null),
  /** Durée en trimestres : durée proposée quand l'initiative (ou un de ses lots sans durée propre) est placée. Nulle : un trimestre. La fin est calculée (`calendrierDe`), jamais stockée. */
  dureeTrimestres: DureeTrimestres.nullable().default(null),
  /** Trimestre de démarrage (`2027-T2`) : la seule date de l'initiative (UX-E12-F01). Nul : « à dater ». Omis du fichier tant que nul. */
  demarrage: Trimestre.nullable().default(null),
  /**
   * Priorité P1 à P3 : `p3` par défaut (un fichier d'avant n'invente aucune P1), modifiée dans la fiche (`definirPriorite`). Le rang des P1
   * est retiré par UX-E12-L4 : un fichier qui porte encore `rang` est refusé (strictObject, aucune lecture tolérante).
   */
  priorite: Priorite.default('p3'),
  /** Notes du score WSJF (coût du retard et taille), saisies ; le score est calculé par le code (`scoreWsjf`). */
  wsjf: Wsjf.nullable().default(null),
  qualification: Qualification,
  /** Abandon (UX-E01-F06) : motif, date et statut d'avant, pour pouvoir réactiver l'initiative dans l'état où elle était. Nuls tant qu'elle n'est pas abandonnée. */
  motifAbandon: z.string().trim().min(1).max(1000).nullable().default(null),
  dateAbandon: DateIso.nullable().default(null),
  statutAvantAbandon: StatutInitiative.exclude(['abandonnee', 'cloturee']).nullable().default(null),
  /** Date de livraison (UX-E10-F03) : posée par le code quand l'initiative passe clôturée ou livrée ; omise du fichier tant que nulle. */
  livreeLe: DateIso.nullable().default(null),
  /** Calculé (réponses validées sur 10), indicatif : ne bloque jamais un passage d'étape. */
  completude: z.number().int().min(0).max(10).default(0),
  valeur: Valeur.prefault({}),
  /** Lots adressables (`INI-009-L1`), sans fichier propre. Période calculée : `placementsDeInitiative`. */
  lots: z.array(LotInitiative).max(100).default([]),
  /** Dernier numéro de lot attribué : jamais décrémenté, donc un ID supprimé n'est jamais réutilisé. */
  compteurLots: z.number().int().min(0).default(0),
  /** Documents de gouvernance (liens) et releases du comité de mise en production (UX-E16) : omis du fichier tant que vides. */
  ...champsMisesEnProduction,
  /** Cycle de validation, portes A et B et complexité (L4-E10, ADR projet « cycle de validation, portes et avis »). */
  ...champsValidation,
  /** Revues d'engagement (UX-E21) : portes A et B et revues intermédiaires, rangées dans l'initiative comme les lots (`INI-001-E3`) ; omises du fichier tant que vides. */
  revues: z.array(RevueEngagement).max(REVUES_MAX).default([]),
  /** Dernier numéro de revue attribué : jamais décrémenté, donc un ID retiré n'est jamais réutilisé. */
  compteurRevues: z.number().int().min(0).default(0),
  /** Confiance et surcharges transverses (extension Capacité, L5-E01) ; taille, charge et accompagnement sont calculés (UX-E20-F07). */
  ...champsCapaciteInitiative,
  /** Sous-enveloppes, coût alloué, run, démarrage, statut budget (extension Budget, UX-E04-F02) : omis du fichier tant que vides. */
  ...champsBudgetInitiative,
  /** Idée dont l'initiative est issue (UX-E17) : posée une seule fois par `incorporerIdee` ; omise du fichier tant que nulle. */
  ideeOrigine: IdeId.nullable().default(null),
  /** Fusion (UX-E24) : posée sur l'initiative absorbée (statut `abandonnee`, règle de `coherence.ts`) ; omise du fichier tant que nulle. */
  fusion: FusionInitiative.nullable().default(null),
  ...champsCommuns,
})
export type Initiative = z.infer<typeof Initiative>
