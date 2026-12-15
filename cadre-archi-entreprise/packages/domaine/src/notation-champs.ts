import { z } from 'zod'
import { Personne } from './objets/commun.ts'
import { DateIso } from './temps.ts'

// Énumérations et champs stockés de la notation (UX-E10-L1), à part de `notation.ts` pour que `objets/application.ts`
// les importe sans cycle (notation → time → application).

// --- Énumérations (codes neutres) ---

export const NiveauDette = z.enum(['faible', 'moyenne', 'forte'])
export const NiveauStabilite = z.enum(['bonne', 'moyenne', 'mauvaise'])
export const NiveauCompletude = z.enum(['complete', 'partielle', 'insuffisante'])
export const NiveauSatisfaction = z.enum(['bonne', 'moyenne', 'mauvaise'])
export const NiveauContournements = z.enum(['aucun', 'quelques_uns', 'nombreux'])
export const NiveauFinDeSupport = z.enum(['supportee', 'moins_de_2_ans', 'hors_support'])
export const ProvenanceNotation = z.enum(['saisi', 'importe', 'assistant', 'calcul'])
export const AxeNotation = z.enum(['sante', 'adequation'])
export const CritereNotation = z.enum(['fin_support', 'dette', 'stabilite', 'architecture', 'completude', 'satisfaction', 'contournements'])
export const ModeNote = z.enum(['proposee', 'forcee', 'manuelle'])
export const PrioriteRefonte = z.enum(['haute', 'moyenne', 'basse'])
export const MotifRevue = z.enum(['revue_planifiee', 'livraison', 'fin_support', 'referentiel_techno', 'revue_architecture'])
export const StatutRevue = z.enum(['a_noter', 'a_jour', 'a_revoir'])

export type NiveauDette = z.infer<typeof NiveauDette>
export type NiveauFinDeSupport = z.infer<typeof NiveauFinDeSupport>
export type ProvenanceNotation = z.infer<typeof ProvenanceNotation>
export type AxeNotation = z.infer<typeof AxeNotation>
export type CritereNotation = z.infer<typeof CritereNotation>
export type ModeNote = z.infer<typeof ModeNote>
export type PrioriteRefonte = z.infer<typeof PrioriteRefonte>
export type MotifRevue = z.infer<typeof MotifRevue>
export type StatutRevue = z.infer<typeof StatutRevue>

// --- Schémas stockés dans l'application (F01, F02, F03) ---

/** Note de 1 à 5. */
export const NoteSurCinq = z.number().int().min(1).max(5)

/** Valeur saisie avec sa trace : provenance, auteur, date (RG-CRI-08). */
const critereSaisi = <T extends z.ZodType>(valeur: T) =>
  z.strictObject({ valeur, provenance: ProvenanceNotation, par: Personne, le: DateIso }).nullable().default(null)

/** Critères saisis (RG-CRI-01, 02). La fin de support se calcule (F04), l'architecture vient de F06 : ni l'une ni l'autre n'est ici. */
export const CriteresNotation = z.strictObject({
  dette: critereSaisi(NiveauDette),
  stabilite: critereSaisi(NiveauStabilite),
  completude: critereSaisi(NiveauCompletude),
  satisfaction: critereSaisi(NiveauSatisfaction),
  contournements: critereSaisi(NiveauContournements),
})
export type CriteresNotation = z.infer<typeof CriteresNotation>
export const CRITERES_SAISIS = ['dette', 'stabilite', 'completude', 'satisfaction', 'contournements'] as const satisfies readonly (keyof CriteresNotation)[]
export type CritereSaisi = (typeof CRITERES_SAISIS)[number]

/** Nombre d'utilisateurs : un poids, hors de toute note (RG-CRI-09). */
export const NombreUtilisateurs = z.strictObject({ valeur: z.number().int().min(0).max(100_000_000), provenance: ProvenanceNotation, par: Personne, le: DateIso })
export type NombreUtilisateurs = z.infer<typeof NombreUtilisateurs>

/** Note retenue d'un axe : mode, proposée au moment du geste, motif facultatif (EPIC Q6), trace (RG-NRE-04). La valeur est dans `santeTechnique` / `adequationFonctionnelle`. */
export const NoteRetenue = z.strictObject({
  mode: ModeNote,
  proposee: NoteSurCinq.nullable().default(null),
  motif: z.string().trim().min(1).max(500).nullable().default(null),
  provenance: z.enum(['saisi', 'importe', 'assistant']).default('saisi'),
  par: Personne,
  le: DateIso,
})
export type NoteRetenue = z.infer<typeof NoteRetenue>

// --- Avis général et revue par onglet (UX-E19, LLD docs/lld/UX-E19.md) ---

/** Avis général d'un onglet d'adéquation (D6) : obligatoire à l'enregistrement de l'onglet, jamais rédigé par l'assistant. */
/** Origine de l'avis (UX-E32) : `assistant` seulement si la personne a enregistré le texte proposé tel quel ; corrigé, il est saisi par la personne. */
export const AvisGeneral = z.strictObject({ texte: z.string().trim().min(1).max(2000), par: Personne, le: DateIso, origine: z.enum(['personne', 'assistant']).default('personne') })
export type AvisGeneral = z.infer<typeof AvisGeneral>

/** Confirmation d'un onglet « revu sans changement » : l'auteur et la date, jamais de texte. */
export const ConfirmationRevue = z.strictObject({ par: Personne, le: DateIso })
export type ConfirmationRevue = z.infer<typeof ConfirmationRevue>

// --- Propositions de l'assistant pour la notation (UX-E10-F12, LLD docs/lld/UX-E10-F12.md) ---

/** Critères que l'assistant peut proposer : les cinq critères saisis. */
export const CritereProposable = z.enum(CRITERES_SAISIS)
export type CritereProposable = z.infer<typeof CritereProposable>
export const StatutPropositionNotation = z.enum(['propose', 'retenue', 'ecartee'])
export type StatutPropositionNotation = z.infer<typeof StatutPropositionNotation>
export const MAX_CITATIONS_NOTATION = 3
export const MAX_SOURCES_NOTATION = 10
export const MAX_EXTRAIT_NOTATION = 600

/**
 * Citation d'une source délimitée : nom du bloc, repère (diapositive, horodatage), locuteur (transcription), extrait littéral vérifié par
 * le code. Repère et locuteur sont repris par le code du passage où l'extrait est retrouvé, quand la source en a.
 */
export const CitationNotation = z.strictObject({
  source: z.string().trim().min(1).max(80),
  repere: z.string().trim().min(1).max(80).nullable().default(null),
  locuteur: z.string().trim().min(1).max(80).nullable().default(null),
  extrait: z.string().trim().min(1).max(MAX_EXTRAIT_NOTATION),
})
export type CitationNotation = z.infer<typeof CitationNotation>

/** Nature d'une source lue par l'assistant (UX-E10-L6, audit M5a). */
export const NatureSourceProposition = z.enum(['fiche', 'document', 'transcription', 'initiative', 'graphe', 'regles'])
export type NatureSourceProposition = z.infer<typeof NatureSourceProposition>
/**
 * Descripteur d'une source, posé par le code (jamais par le modèle) : le nom du bloc tel que les citations le reprennent, sa nature,
 * l'objet d'où elle vient, son titre et sa date. L'écran en compose le libellé (« Transcription · 03/12/2026 »).
 */
export const SourceProposition = z.strictObject({
  nom: z.string().trim().min(1).max(80),
  nature: NatureSourceProposition,
  objet: z.string().max(40).nullable().default(null),
  titre: z.string().max(300).nullable().default(null),
  date: DateIso.nullable().default(null),
})
export type SourceProposition = z.infer<typeof SourceProposition>

/** Valeur proposable d'un critère : son code neutre, ou une note de 1 à 5 pour l'architecture. */
export const VALEURS_PROPOSABLES = {
  dette: NiveauDette,
  stabilite: NiveauStabilite,
  completude: NiveauCompletude,
  satisfaction: NiveauSatisfaction,
  contournements: NiveauContournements,
} as const satisfies Record<CritereProposable, z.ZodType>

export const valeurProposeeValide = (critere: CritereProposable, valeur: unknown): boolean => VALEURS_PROPOSABLES[critere].safeParse(valeur).success

export const PropositionCritere = z
  .strictObject({
    critere: CritereProposable,
    valeur: z.union([z.string().max(40), z.number()]),
    motif: z.string().trim().min(1).max(300),
    citations: z.array(CitationNotation).min(1).max(MAX_CITATIONS_NOTATION),
    statut: StatutPropositionNotation.default('propose'),
  })
  .refine((p) => valeurProposeeValide(p.critere, p.valeur), { message: 'valeur_invalide', path: ['valeur'] })
export type PropositionCritere = z.infer<typeof PropositionCritere>

/** Dernière demande à l'assistant (une seule à la fois : une nouvelle demande remplace le bloc). Omise du fichier tant qu'elle est nulle. */
export const PropositionsNotation = z.strictObject({
  demandeeLe: DateIso,
  demandeePar: Personne,
  modele: z.string().max(200),
  versionPrompt: z.string().max(40),
  sources: z.array(SourceProposition).max(MAX_SOURCES_NOTATION).default([]),
  propositions: z.array(PropositionCritere).max(CritereProposable.options.length).default([])
    .refine((l) => new Set(l.map((p) => p.critere)).size === l.length, { message: 'critere_en_double' }),
  /** UX-E32 : avis général proposé dans le même appel ; il n'est écrit qu'à l'enregistrement de l'onglet, jamais avant. */
  avis: z.strictObject({ fonctionnel: z.string().trim().min(1).max(2000).nullable().default(null), technique: z.string().trim().min(1).max(2000).nullable().default(null) }).nullable().default(null),
})
export type PropositionsNotation = z.infer<typeof PropositionsNotation>

/** Champs de notation de l'application (UX-E10-L1), tous facultatifs et omis du fichier tant qu'ils sont vides (`sansNotationVide`). */
export const champsNotationApplication = {
  criteres: CriteresNotation.prefault({}),
  nombreUtilisateurs: NombreUtilisateurs.nullable().default(null),
  retenueSante: NoteRetenue.nullable().default(null),
  retenueAdequation: NoteRetenue.nullable().default(null),
  /** Date de la dernière revue de la notation (RG-REV-01) ; nulle : jamais revue par l'outil. */
  revueNotationLe: DateIso.nullable().default(null),
  /** UX-E19 (Q1) : date de mise à jour par onglet ; omises du fichier tant qu'elles sont nulles. `revueNotationLe` disparaît à l'étape 2. */
  revueFonctionnelLe: DateIso.nullable().default(null),
  revueTechniqueLe: DateIso.nullable().default(null),
  /** UX-E19 (D6) : avis général de chaque onglet ; nul tant que l'onglet n'est pas enregistré. */
  avisFonctionnel: AvisGeneral.nullable().default(null),
  avisTechnique: AvisGeneral.nullable().default(null),
  /** « Revu sans changement » (UX-E19) : qui a confirmé l'onglet et quand, sans toucher aux notes ; remis à nul dès que l'onglet est réenregistré. */
  confirmationFonctionnelle: ConfirmationRevue.nullable().default(null),
  confirmationTechnique: ConfirmationRevue.nullable().default(null),
  /** Propositions de l'assistant (UX-E10-F12) ; omises du fichier tant qu'elles sont nulles. */
  propositionsNotation: PropositionsNotation.nullable().default(null),
} as const
