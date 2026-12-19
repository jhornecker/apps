import { z } from 'zod'
import { CampagneId, DecisionId, ExerciceId, LotIniId } from './id.ts'
import { CodeParametre } from './codes.ts'
import { indexDe, trimestreDe, Trimestre } from './consolidation.ts'
import { Personne } from './objets/commun.ts'
import { DateIso } from './temps.ts'

// Extension Budget (UX-E04, F01 et F02) : schémas partagés, conversions d'exercice et traitement « aucune trace » sans l'extension.
// Montants en euros entiers (`devise` du référentiel), jamais en K€ dans les fichiers.

import { MontantEuros } from './montant.ts'
export { MontantEuros }
/** Montant signé : le run peut être négatif (décommissionnement). */
export const MontantSigne = z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000)
export type MontantSigne = z.infer<typeof MontantSigne>
export const Pourcentage = z.number().int().min(0).max(100)
export type Pourcentage = z.infer<typeof Pourcentage>
/** Équivalent temps plein, deux décimales au plus. */
export const Etp = z
  .number()
  .min(0)
  .max(100_000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, { message: 'deux_decimales_au_plus' })
export type Etp = z.infer<typeof Etp>
/** Taux journalier, en euros. */
/** TJ des sorties calculées : une seule source, `Tjm` (`tjm.ts`, UX-E34). */
export { Tjm as Tj } from './tjm.ts'

/** Mois de début de l'exercice : un début de trimestre civil, car les placements sont au trimestre (F01 V1-3). */
export const DebutExercice = z.union([z.literal(1), z.literal(4), z.literal(7), z.literal(10)])
export type DebutExercice = z.infer<typeof DebutExercice>
export const AnneeExercice = z.number().int().min(2000).max(2200)
export type AnneeExercice = z.infer<typeof AnneeExercice>

// --- Conversions d'exercice (reprises d'UX-E03) ---

const decalageTrimestres = (debutMois: DebutExercice): number => (debutMois - 1) / 3

/** Les quatre trimestres civils d'un exercice (`2027`, début en avril : `2027-T2`, `2027-T3`, `2027-T4`, `2028-T1`). */
export const trimestresDeExercice = (annee: AnneeExercice, debutMois: DebutExercice): readonly [Trimestre, Trimestre, Trimestre, Trimestre] => {
  const debut = annee * 4 + decalageTrimestres(debutMois)
  return [trimestreDe(debut), trimestreDe(debut + 1), trimestreDe(debut + 2), trimestreDe(debut + 3)]
}

/** Année de l'exercice (année où il commence) qui contient ce trimestre. */
export const exerciceDeTrimestre = (t: Trimestre, debutMois: DebutExercice): AnneeExercice =>
  Math.floor((indexDe(t) - decalageTrimestres(debutMois)) / 4)

/** Rang (1 à 4) du trimestre dans son exercice. */
export const rangDansExercice = (t: Trimestre, debutMois: DebutExercice): 1 | 2 | 3 | 4 => {
  const rang = ((((indexDe(t) - decalageTrimestres(debutMois)) % 4) + 4) % 4) + 1
  return rang === 1 ? 1 : rang === 2 ? 2 : rang === 3 ? 3 : 4
}

// --- Montants de l'initiative (F02) ---

export const NatureMontant = z.enum(['capex', 'opex'])
export type NatureMontant = z.infer<typeof NatureMontant>
/** Régie = interne ; externe = forfait, centre de services. */
export const SourceMontant = z.enum(['interne', 'externe'])
export type SourceMontant = z.infer<typeof SourceMontant>
export const SousEnveloppe = z.strictObject({
  /** Nul : libellé par défaut, dans le fichier de langue. */
  libelle: z.string().trim().min(1).max(120).nullable().default(null),
  montant: MontantEuros,
  nature: NatureMontant.default('capex'),
  source: SourceMontant.default('interne'),
  /** Lot de l'initiative auquel appartient cette ligne de build (UX-E40, RG-BUD-01) ; absente : ligne pas encore rattachée (fichier d'avant la migration). */
  lot: LotIniId.optional(),
  /** UX-E36 : sous-enveloppe posée par la rallonge accordée de cette décision ; absente pour une saisie ordinaire. */
  rallonge: DecisionId.optional(),
  /** Trimestres relevés en dépassement que la rallonge couvre (rangés ici, jamais ré-étalés). */
  couvre: z.array(Trimestre).max(80).optional(),
})
export type SousEnveloppe = z.infer<typeof SousEnveloppe>

// --- Enveloppes saisies en lignes (UX-E04-F21, RG-VEN-01, 02, 10 ; LLD `docs/lld/budget-ventile-capex-opex.md` § 2.1) ---

/** Nombre de lignes d'une enveloppe (globale ou d'un portefeuille). */
export const MAX_LIGNES_ENVELOPPE = 20

/** Une ligne d'enveloppe : libellé facultatif, nature (capex par défaut, comme une sous-enveloppe d'initiative) et montant en euros. */
export const LigneEnveloppe = z.strictObject({
  /** Nul : libellé par défaut, dans le fichier de langue. */
  libelle: z.string().trim().min(1).max(120).nullable().default(null),
  nature: NatureMontant.default('capex'),
  montant: MontantEuros,
})
export type LigneEnveloppe = z.infer<typeof LigneEnveloppe>

/** Parts CAPEX et OPEX d'une enveloppe (euros non arrondis). */
export type PartsEnveloppe = { readonly capex: number; readonly opex: number }

/**
 * RG-VEN-10 : part CAPEX = Σ des lignes `capex` ; **sans ligne, tout le montant est CAPEX** (même défaut que l'initiative). Part OPEX = total − CAPEX.
 * Nulle si l'enveloppe est nulle.
 */
export const partsEnveloppe = (enveloppe: number | null, lignes: readonly Pick<LigneEnveloppe, 'nature' | 'montant'>[]): PartsEnveloppe | null => {
  if (enveloppe === null) return null
  if (lignes.length === 0) return { capex: enveloppe, opex: 0 }
  const capex = lignes.filter((l) => l.nature === 'capex').reduce((t, l) => t + l.montant, 0)
  return { capex, opex: enveloppe - capex }
}

/** Invariant RG-VEN-01 : lignes non vides ⇒ le total stocké est la somme des montants. */
export const enveloppeCoherente = (enveloppe: number | null, lignes: readonly Pick<LigneEnveloppe, 'montant'>[]): boolean =>
  lignes.length === 0 || enveloppe === lignes.reduce((t, l) => t + l.montant, 0)
export const NatureRun = z.enum(['licences', 'tma', 'hebergement', 'autre'])
export type NatureRun = z.infer<typeof NatureRun>
export const DebutRun = z.enum(['livraison', 'demarrage'])
export type DebutRun = z.infer<typeof DebutRun>
export const RunInitiative = z.strictObject({
  /** Euros par an ; négatif = décommissionnement. */
  annuel: MontantSigne,
  debut: DebutRun.default('livraison'),
  nature: NatureRun.default('autre'),
})
export type RunInitiative = z.infer<typeof RunInitiative>
export const StatutBudget = z.enum(['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue'])
export type StatutBudget = z.infer<typeof StatutBudget>
/** Build plafonné sur un exercice (F06) ; ignoré pour un autre exercice. */
export const EtalementExercice = z.strictObject({ exercice: ExerciceId, build: MontantEuros })
export type EtalementExercice = z.infer<typeof EtalementExercice>

// --- Campagnes de l'exercice (UX-E04-F11) ---

/** Période d'une campagne, en code neutre : nature, début et durée s'en déduisent (`PERIODES_CAMPAGNE`, `budget-campagnes.ts`). Une campagne par période. */
export const PeriodeCampagne = z.enum(['annuelle', 't1', 't2', 't3', 't4', 's1', 's2'])
export type PeriodeCampagne = z.infer<typeof PeriodeCampagne>
export const NatureCampagne = z.enum(['annuelle', 'periode'])
export type NatureCampagne = z.infer<typeof NatureCampagne>
/** Pas d'état « prévue » : une campagne n'existe qu'ouverte (F11 Q1). `cloturee` est posé par la clôture (F15). */
export const EtatCampagne = z.enum(['en_cours', 'cloturee'])
export type EtatCampagne = z.infer<typeof EtatCampagne>

/** Annotation d'arbitrage (UX-E04-F07) : une note courte, texte brut, une seule valeur courante (historisée). */
export const AnnotationArbitrage = z.string().trim().min(1).max(500)
export type AnnotationArbitrage = z.infer<typeof AnnotationArbitrage>

// --- Reste à faire (UX-E04-F14) ---

/** Consommation figée d'un trimestre passé (euros entiers). */
export const PasseTrimestre = z.strictObject({ trimestre: Trimestre, montant: MontantEuros })
export type PasseTrimestre = z.infer<typeof PasseTrimestre>

/**
 * Revue courante du reste à faire (F14, LLD V14-2) : le passé **figé** jusqu'au trimestre d'arrêt `arrete` inclus (part antérieure comprise), par trimestre ;
 * le reste à faire n'est pas stocké (coût total alloué − Σ passé), ni la durée (`dureeTrimestres`). Le motif est dans la note d'écriture.
 */
export const ResteAFaire = z
  .strictObject({
    exercice: ExerciceId,
    arrete: Trimestre,
    passe: z.array(PasseTrimestre).max(80),
    /** Repère facultatif saisi par le chef de projet (0 à 100) ; n'entre dans aucun calcul. */
    featuresLivreesPct: Pourcentage.nullable().default(null),
  })
  .superRefine((r, ctx) => {
    let precedent = -Infinity
    r.passe.forEach((l, k) => {
      const q = indexDe(l.trimestre)
      if (q <= precedent) ctx.addIssue({ code: 'custom', path: ['passe', k, 'trimestre'], message: 'ordre_invalide' })
      if (q > indexDe(r.arrete)) ctx.addIssue({ code: 'custom', path: ['passe', k, 'trimestre'], message: 'apres_l_arret' })
      precedent = q
    })
  })
export type ResteAFaire = z.infer<typeof ResteAFaire>

/** Relevé du consommé réel d'un trimestre (UX-E36) : un relevé remplace le précédent du même trimestre. */
export const ReleveConsomme = z.strictObject({
  trimestre: Trimestre,
  euros: MontantEuros,
  jours: z.number().min(0).max(100_000).nullable().default(null),
  source: z.enum(['saisie', 'import']).default('saisie'),
  le: DateIso,
  par: Personne,
})
export type ReleveConsomme = z.infer<typeof ReleveConsomme>

/** Prévu modulé d'un trimestre sans relevé (« Étaler » ou saisie à la main, UX-E36) ; le prévu d'origine est celui du phasage. */
export const ModulationTrimestre = z.strictObject({ trimestre: Trimestre, montant: MontantEuros })
export type ModulationTrimestre = z.infer<typeof ModulationTrimestre>

/** Champs budget de l'initiative : tous facultatifs, omis du fichier tant qu'ils sont vides (aucune migration). */
export const champsBudgetInitiative = {
  /** Vide : non chiffrée. Sans découpage, une seule sous-enveloppe capex interne, libellé nul. */
  sousEnveloppes: z.array(SousEnveloppe).max(20).default([]),
  /** Nul : alloué = demandé. Posé par un ajustement (F06, L6), à la baisse comme à la hausse ; motif facultatif dans l'historique. */
  coutTotalAlloue: MontantEuros.nullable().default(null),
  run: RunInitiative.nullable().default(null),
  /** Build plafonné sur un exercice (F06) ; ignoré pour un autre exercice. */
  etalement: EtalementExercice.nullable().default(null),
  statutBudget: StatutBudget.nullable().default(null),
  /** Surcharge du % des fonctions transverses (code → %) ; `{}` : % de l'exercice. */
  transversesPct: z.record(CodeParametre, Pourcentage).default({}),
  /** Vrai : le coût des fonctions transverses (architecture comprise) s'ajoute au coût saisi ; faux (défaut) : déjà inclus dans ce qui est saisi. */
  transversesEnPlus: z.literal(true).optional(),
  /** RG-BUD-01 : la migration a réparti le budget d'avant sur les lots au prorata des durées ; levé à la première écriture des sous-enveloppes. Omis du fichier tant qu'il n'est pas posé. */
  budgetReparti: z.literal(true).optional(),
  /** Note libre posée à l'arbitrage (F07), 500 caractères au plus ; nulle par défaut. */
  annotationArbitrage: AnnotationArbitrage.nullable().default(null),
  /** Campagne où l'initiative est retenue (F12) ; nulle : seulement projetée, ou ni l'un ni l'autre. */
  campagneRetenue: CampagneId.nullable().default(null),
  /** Revue du reste à faire (F14) ; nulle : le plan d'origine continue. */
  resteAFaire: ResteAFaire.nullable().default(null),
  /** Consommé réel par trimestre (UX-E36), 80 au plus, un par trimestre, trié. */
  consomme: z.array(ReleveConsomme).max(80).default([]).superRefine((l, ctx) => {
    l.forEach((r, k) => {
      const avant = l[k - 1]
      if (avant !== undefined && indexDe(r.trimestre) <= indexDe(avant.trimestre)) ctx.addIssue({ code: 'custom', path: [k, 'trimestre'], message: 'ordre_invalide' })
    })
  }),
  /** Prévu modulé des trimestres sans relevé (UX-E36), 40 au plus, un par trimestre, trié. */
  modulation: z.array(ModulationTrimestre).max(40).default([]).superRefine((l, ctx) => {
    l.forEach((r, k) => {
      const avant = l[k - 1]
      if (avant !== undefined && indexDe(r.trimestre) <= indexDe(avant.trimestre)) ctx.addIssue({ code: 'custom', path: [k, 'trimestre'], message: 'ordre_invalide' })
    })
  }),
} as const

/** Clés budget de l'initiative, retirées des lectures quand l'extension est inactive et omises des fichiers tant que vides. */
export const CLES_BUDGET_INITIATIVE = ['sousEnveloppes', 'coutTotalAlloue', 'run', 'etalement', 'statutBudget', 'transversesPct', 'annotationArbitrage', 'campagneRetenue', 'resteAFaire', 'consomme', 'modulation'] as const
/** Clé budget d'un lot (UX-E40) : son budget, montant simple. */
export const CLES_BUDGET_LOT = ['budget'] as const
/** Les clés budget par type d'objet qui les porte. */
/** Clé budget de la décision (UX-E04-F04) : le différentiel d'un snapshot acté. */
export const CLES_BUDGET_DECISION = ['arbitrageBudgetaire', 'demandeBudgetaire'] as const
export const CHAMPS_BUDGET = { initiative: CLES_BUDGET_INITIATIVE, decision: CLES_BUDGET_DECISION } as const

// --- Extension inactive : aucune trace ---

const ID_LOT = /^INI-\d{3,}-L\d+$/
const clesBudgetDe = (o: Record<string, unknown>): readonly string[] =>
  o['type'] === 'initiative' ? CLES_BUDGET_INITIATIVE : o['type'] === 'decision' ? CLES_BUDGET_DECISION : typeof o['id'] === 'string' && ID_LOT.test(o['id']) && 'livrables' in o ? CLES_BUDGET_LOT : []

/**
 * Une ligne chiffrée d'une revue d'engagement (UX-E21) : budget vu, écart demandé, ligne du volet, option d'une décision, lien `franchit`. Elle porte toujours le montant et la durée
 * ensemble ; sans l'extension Budget, seule la durée reste (LLD revue-engagement § 2.10).
 */
const ligneMontantDuree = (o: Record<string, unknown>): boolean => 'montant' in o && 'dureeTrimestres' in o

/**
 * Retire d'une valeur JSON (réponse d'API) toute notion de budget : clés budget de l'initiative et de la décision, et montant des lignes chiffrées des revues d'engagement
 * (budget proposé, instantané, options et lien `franchit` d'une décision de revue : le montant devient nul, la durée reste). Copie profonde ; l'entrée n'est pas
 * modifiée. À appliquer quand l'extension Budget est inactive. L'objet `exercice` n'est pas retiré ici : il est invisible (`objetVisible`).
 */
export const masquerBudget = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(masquerBudget)
  if (valeur === null || typeof valeur !== 'object') return valeur
  const o = valeur as Record<string, unknown>
  const retirer = clesBudgetDe(o)
  const masque = Object.fromEntries(Object.entries(o).filter(([k]) => !retirer.includes(k)).map(([k, v]) => [k, masquerBudget(v)]))
  return ligneMontantDuree(o) ? { ...masque, montant: null } : masque
}

const vide = (v: unknown): boolean =>
  v === null || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0)

/**
 * Pour l'écriture des fichiers : retire les clés budget **vides** (nulles, listes ou objets vides) d'une initiative ou d'une décision. Un référentiel
 * qui n'utilise pas l'extension garde des fichiers sans aucune clé budget ; un champ renseigné est écrit.
 */
export const sansBudgetVide = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(sansBudgetVide)
  if (valeur === null || typeof valeur !== 'object') return valeur
  const o = valeur as Record<string, unknown>
  const cles = clesBudgetDe(o)
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => !(cles.includes(k) && vide(v))).map(([k, v]) => [k, sansBudgetVide(v)]))
}
