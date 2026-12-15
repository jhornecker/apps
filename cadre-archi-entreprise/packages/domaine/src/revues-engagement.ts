import { z } from 'zod'
import { DecisionId, InstanceId, LotIniId, OptionId, RevueIniId } from './id.ts'
import { CodeParametre, TypeInstance } from './codes.ts'
import { DateIso } from './temps.ts'
import { Personne, PersonneDesignee, TraceSaisie } from './objets/commun.ts'
import { AvisArchitecture, IssueRevue, ISSUES_PAR_TYPE, TypeRevue } from './parametrage-validation.ts'
import { MATURITES_CHIFFRAGE, StatutAttendu } from './validation.ts'

// Revues d'engagement (UX-E21, LLD `docs/lld/revue-engagement.md` § 2.2) : schéma de la revue, embarquée dans l'initiative (`INI-001-E3`),
// comme les lots. Les règles sont dans `revues-lecture.ts`, `revues-regles.ts`, `revues-attendus.ts`, `revues-volet.ts`, `revues-effets.ts`
// et `revues-options.ts`. Ce fichier n'importe ni `objets/decision.ts` ni `objets/initiative.ts` (qui, eux, l'importent) : aucun cycle.

/** Périmètre d'une revue ou d'une option : l'initiative entière, ou 1 à 20 lots distincts de l'initiative (D18). */
export const PerimetreRevue = z.discriminatedUnion('portee', [
  z.strictObject({ portee: z.literal('initiative') }),
  z.strictObject({
    portee: z.literal('lots'),
    lots: z.array(LotIniId).min(1).max(20).refine((l) => new Set(l).size === l.length, { message: 'lot_en_double' }),
  }),
])
export type PerimetreRevue = z.infer<typeof PerimetreRevue>

/** Nature d'une demande au comité : la demande initiale du projet, ou un supplément. */
export const NatureDemande = z.enum(['initiale', 'supplementaire'])
export type NatureDemande = z.infer<typeof NatureDemande>

/** Écart demandé (nommé ainsi : `EcartBudget` existe déjà pour les snapshots) au budget validé à ce jour (T4) : montant (peut être négatif) et durée en trimestres, chacun facultatif. */
export const EcartBudgetDemande = z.strictObject({
  montant: z.number().finite().nullable().default(null),
  dureeTrimestres: z.number().int().nullable().default(null),
})
export type EcartBudgetDemande = z.infer<typeof EcartBudgetDemande>

/** Motif d'une revue intermédiaire : « besoin de plus » (budget, lots, durée) ou « arbitrage » (§ 2.2). */
export const MOTIFS_REVUE = ['budget', 'perimetre', 'calendrier', 'arbitrage', 'autre'] as const
export const MotifDemandeRevue = z.enum(MOTIFS_REVUE)
export type MotifDemandeRevue = z.infer<typeof MotifDemandeRevue>

const MontantBudget = z.number().finite()

/** Le budget vu à la saisie (budget validé à ce jour : coût total alloué et durée), pour détecter « le budget a changé depuis la demande » (T4). */
export const BudgetVuRevue = z.strictObject({
  montant: MontantBudget.nullable().default(null),
  dureeTrimestres: z.number().int().nullable().default(null),
})
export type BudgetVuRevue = z.infer<typeof BudgetVuRevue>

/** Le budget demandé au comité (D19, T4) : le budget vu à la saisie et l'écart demandé ; à l'acceptation, budget écrit = budget courant + écart accordé. */
export const BudgetProposeRevue = z.strictObject({
  avantVu: BudgetVuRevue.prefault({}),
  ecart: EcartBudgetDemande.prefault({}),
  /** Qui a validé la demande, quand, et si elle était reprise du chiffrage (UX-E32-F04) ; nulle pour une demande d'avant la trace. */
  trace: TraceSaisie.nullable().default(null),
})
export type BudgetProposeRevue = z.infer<typeof BudgetProposeRevue>

/**
 * Attendu déclaré à la main (cadrage détaillé) ou forcé (RG-REV-23) : un attendu **dérivé** n'est jamais déclaré ; son seul enregistrement
 * possible est un forçage (`force`), avec motif, auteur et date obligatoires. Le forçage tombe de lui-même quand sa cause disparaît.
 */
export const AttenduRevue = z
  .strictObject({
    code: CodeParametre,
    statut: StatutAttendu,
    /** Précision libre ; texte non fiable, affiché assaini. */
    note: z.string().trim().max(500).nullable().default(null),
    force: z.boolean().default(false),
    motif: z.string().trim().min(1).max(500).nullable().default(null),
    par: Personne.nullable().default(null),
    le: DateIso.nullable().default(null),
  })
  .superRefine((a, ctx) => {
    const trace = a.motif !== null && a.par !== null && a.le !== null
    const aucune = a.motif === null && a.par === null && a.le === null
    if (a.force && !trace) ctx.addIssue({ code: 'custom', path: ['motif'], message: 'forcage_sans_motif' })
    if (!a.force && !aucune) ctx.addIssue({ code: 'custom', path: ['force'], message: 'trace_sans_forcage' })
    if (a.force && a.statut !== 'fourni') ctx.addIssue({ code: 'custom', path: ['statut'], message: 'forcage_non_fourni' })
  })
export type AttenduRevue = z.infer<typeof AttenduRevue>

// --- Volet budget (§ 2.4 et 8.3) : même forme pour le montant et pour la durée ---

/** Un montant et une durée (chacun nul sans l'extension Budget, ou quand la dimension n'est pas demandée). */
export const LigneVolet = z.strictObject({
  montant: MontantBudget.nullable().default(null),
  dureeTrimestres: z.number().int().nullable().default(null),
})
export type LigneVolet = z.infer<typeof LigneVolet>

export const DECISIONS_VOLET = ['en_attente', 'valide', 'valide_en_partie', 'reporte', 'refuse', 'arrete', 'suspendu'] as const
export const DecisionVolet = z.enum(DECISIONS_VOLET)
export type DecisionVolet = z.infer<typeof DecisionVolet>

/**
 * Volet « Validation budgétaire » (D21, D27), calculé par `voletBudget` et figé dans l'instantané après la séance. Les écarts sont donnés en
 * positif quand on demande plus (« + 40 k€ »). `inchange` : demande nulle, le volet dit « budget inchangé » (jamais « + 0 k€ », T9).
 */
export const VoletBudget = z.strictObject({
  avant: LigneVolet,
  demande: z.strictObject({ ecart: LigneVolet, nature: NatureDemande }),
  /** Seulement quand l'accordé diffère de la demande (T10). */
  accorde: z.strictObject({ ecart: LigneVolet, enTotalite: z.boolean() }).nullable(),
  apres: LigneVolet,
  inchange: z.boolean(),
  decision: DecisionVolet,
})
export type VoletBudget = z.infer<typeof VoletBudget>

/** Posé par le code à l'acceptation, quelle que soit l'issue, jamais modifié ensuite (D20, B4) : ce que la revue tranchée affiche et dont le score se lit. */
export const InstantaneRevue = z.strictObject({
  figeLe: DateIso,
  /** État de **tous** les attendus (dérivés compris) : `auto` pour un attendu calculé, `force` pour un forçage. */
  attendus: z.array(z.strictObject({ code: CodeParametre, statut: StatutAttendu, auto: z.boolean(), force: z.boolean() })).max(50),
  /** Nul pour une revue A sans budget d'études. */
  volet: VoletBudget.nullable(),
  perimetre: PerimetreRevue,
  maturite: z.enum(MATURITES_CHIFFRAGE),
  avis: z.strictObject({ decision: DecisionId, avis: AvisArchitecture }).nullable(),
  decision: DecisionId.nullable(),
  decideur: PersonneDesignee.nullable(),
  optionRetenue: z.union([OptionId, z.literal('aucune')]).nullable(),
  nature: NatureDemande,
})
export type InstantaneRevue = z.infer<typeof InstantaneRevue>

/**
 * Réouverture d'une porte tranchée (UX-E35, LLD parcours-portes-serveur § 2.4) : posée au rendu de la décision qui remplace la précédente. Garde l'issue et l'instantané
 * d'avant (jamais retirés) : qui a rouvert, quand, pourquoi, quelle décision était en vigueur.
 */
export const ReouvertureRevue = z.strictObject({
  le: DateIso,
  par: Personne,
  motif: z.string().trim().min(1).max(4000),
  ancienne: DecisionId,
  issue: IssueRevue,
  instantane: InstantaneRevue.nullable().default(null),
})
export type ReouvertureRevue = z.infer<typeof ReouvertureRevue>

/** Nombre maximal de réouvertures d'une revue. */
export const REOUVERTURES_MAX = 20

/** Une revue d'engagement (§ 2.2). `type` est fixe une fois créée ; A : toujours l'initiative entière ; `motif` requis pour l'intermédiaire seulement. */
export const RevueEngagement = z
  .strictObject({
    id: RevueIniId,
    type: TypeRevue,
    perimetre: PerimetreRevue.prefault({ portee: 'initiative' }),
    motif: MotifDemandeRevue.nullable().default(null),
    precision: z.string().trim().max(500).nullable().default(null),
    /** Séance choisie ; nulle : « à planifier ». */
    seance: InstanceId.nullable().default(null),
    /** Nul : l'instance du paramétrage du type. */
    instance: TypeInstance.nullable().default(null),
    /** Choisie par l'utilisateur (D32) ; nulle : initiale pour A et B, supplémentaire pour l'intermédiaire (`natureRevue`). */
    nature: NatureDemande.nullable().default(null),
    budgetPropose: BudgetProposeRevue.nullable().default(null),
    attendus: z.array(AttenduRevue).max(50).default([]),
    instantane: InstantaneRevue.nullable().default(null),
    /** Avis de la Design Authority rattaché à **cette** revue. */
    avisArchi: DecisionId.nullable().default(null),
    avis: AvisArchitecture.nullable().default(null),
    decision: DecisionId.nullable().default(null),
    issue: IssueRevue.nullable().default(null),
    trancheeLe: DateIso.nullable().default(null),
    /** Historique des réouvertures (UX-E35) ; vide par défaut, omis du fichier tant qu'il est vide. */
    reouvertures: z.array(ReouvertureRevue).max(REOUVERTURES_MAX).default([]),
    creeLe: DateIso,
    creePar: Personne,
  })
  .superRefine((r, ctx) => {
    const refus = (path: string, message: string): void => ctx.addIssue({ code: 'custom', path: [path], message })
    if (r.type === 'intermediaire' && r.motif === null) refus('motif', 'motif_requis')
    if (r.type !== 'intermediaire' && r.motif !== null) refus('motif', 'motif_intermediaire_seulement')
    if (r.type === 'a' && r.perimetre.portee !== 'initiative') refus('perimetre', 'perimetre_lots_porte_a')
    if (r.issue !== null && !ISSUES_PAR_TYPE[r.type].includes(r.issue)) refus('issue', 'issue_hors_type')
    if ((r.issue === null) !== (r.trancheeLe === null)) refus('trancheeLe', 'issue_et_date_liees')
    if (r.issue === null && (r.decision !== null || r.instantane !== null)) refus('issue', 'non_tranchee_avec_decision')
    if ((r.avisArchi === null) !== (r.avis === null)) refus('avis', 'avis_et_decision_lies')
  })
export type RevueEngagement = z.infer<typeof RevueEngagement>

/** Nombre maximal de revues par initiative. */
export const REVUES_MAX = 60

/** Une revue sans `reouvertures` vides (UX-E35) : un fichier d'avant se relit et se réécrit sans changement. */
const sansReouverturesVides = (revue: unknown): unknown =>
  revue !== null && typeof revue === 'object' && Array.isArray((revue as { reouvertures?: unknown }).reouvertures) && (revue as { reouvertures: unknown[] }).reouvertures.length === 0
    ? Object.fromEntries(Object.entries(revue).filter(([k]) => k !== 'reouvertures'))
    : revue

/** Retire d'une initiative les champs de revue vides : un fichier d'avant se relit et se réécrit sans changement (aucune migration). */
export const sansRevuesVides = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'initiative') return entete
  const sans = Object.entries(entete).filter(([k, v]) => !((k === 'compteurRevues' && v === 0) || (k === 'revues' && Array.isArray(v) && v.length === 0)))
  return Object.fromEntries(sans.map(([k, v]) => (k === 'revues' && Array.isArray(v) ? [k, v.map(sansReouverturesVides)] : [k, v])))
}
