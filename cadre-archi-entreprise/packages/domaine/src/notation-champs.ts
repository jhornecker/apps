import { z } from 'zod'
import { Personne } from './objets/commun.ts'
import { FamilleRegle } from './objets/regle.ts'
import { RegId } from './id.ts'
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

// --- Note d'architecture à trois niveaux (UX-E10-F06, LLD docs/lld/UX-E10-F06.md) ---

/** Avis du niveau 2, par famille ou principe : barème 5, 3, 1 (RG-NAR-02). `AvisArchitecture` désigne déjà l'avis d'une initiative. */
export const AvisFamilleArchitecture = z.enum(['conforme', 'ecarts_mineurs', 'ecart_majeur'])
export type AvisFamilleArchitecture = z.infer<typeof AvisFamilleArchitecture>
/** Cible d'un avis : une famille de règles, ou une règle de niveau `principe` (LLD N6-2). */
export const CibleAvis = z.union([FamilleRegle, RegId])
export type CibleAvis = z.infer<typeof CibleAvis>

/** Niveau 1 : note d'ensemble de l'architecte (RG-NAR-01) ; `assistant` est réservé à une proposition retenue de F12. */
export const NoteArchitecte = z.strictObject({
  note: NoteSurCinq,
  commentaire: z.string().trim().min(1).max(1000).nullable().default(null),
  provenance: z.enum(['saisi', 'assistant']).default('saisi'),
  par: Personne,
  le: DateIso,
})
export type NoteArchitecte = z.infer<typeof NoteArchitecte>

export const AvisFamille = z.strictObject({ cible: CibleAvis, avis: AvisFamilleArchitecture, par: Personne, le: DateIso })
export type AvisFamille = z.infer<typeof AvisFamille>
export const MAX_AVIS_FAMILLES = 50

/** Niveaux 1 et 2, portés par l'application et valables d'une évaluation à l'autre (RG-NAR-05). Le niveau 3 vient de l'évaluation validée. */
export const NotationArchitecture = z.strictObject({
  noteArchitecte: NoteArchitecte.nullable().default(null),
  avisFamilles: z.array(AvisFamille).max(MAX_AVIS_FAMILLES).default([])
    .refine((a) => new Set(a.map((x) => x.cible)).size === a.length, { message: 'cible_en_double' }),
})
export type NotationArchitecture = z.infer<typeof NotationArchitecture>

/** Champs de notation de l'application (UX-E10-L1), tous facultatifs et omis du fichier tant qu'ils sont vides (`sansNotationVide`). */
export const champsNotationApplication = {
  criteres: CriteresNotation.prefault({}),
  nombreUtilisateurs: NombreUtilisateurs.nullable().default(null),
  retenueSante: NoteRetenue.nullable().default(null),
  retenueAdequation: NoteRetenue.nullable().default(null),
  /** Date de la dernière revue de la notation (RG-REV-01) ; nulle : jamais revue par l'outil. */
  revueNotationLe: DateIso.nullable().default(null),
  /** Note d'architecture, niveaux 1 et 2 (UX-E10-F06) ; omise du fichier tant qu'elle est vide. */
  architecture: NotationArchitecture.prefault({}),
} as const
