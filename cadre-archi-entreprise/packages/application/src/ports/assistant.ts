import type { Result } from '@cadre/domaine'

/** Les usages de l'IA : deux au MVP (conventions/ia.md), l'extraction d'objets depuis des documents et la structure des schémas C1 et C2 au lot 2, la conversation (chat avec outils) au lot 3. Le prompt de chaque usage est un fichier versionné de l'adaptateur. */
export const USAGES_ASSISTANT = ['qualification', 'brouillon_adr', 'rediger_arbitrage', 'complexite', 'dossier_porte', 'deck_porte_b', 'extraction', 'schema', 'dossier', 'transcription', 'jurisprudence', 'conversation', 'qualifier_adherence', 'lecture_ordre', 'lissage_campagne', 'noter_application', 'evaluer_regles', 'remplir_source', 'valeur_qualification', 'colonnes_source', 'tableau_plan', 'tableau_lignes', 'schema_mise_en_page', 'schema_depuis_image', 'geste_comprendre', 'geste_options', 'geste_suites', 'dossier_scenarios', 'note_cadrage'] as const
export type UsageAssistant = (typeof USAGES_ASSISTANT)[number]

/** Niveaux de modèle de l'assistant (UX-E10-F16) : valeur jamais stockée ni échangée par l'API. */
export const NIVEAUX_MODELE = ['simple', 'orchestration', 'analyse'] as const
export type NiveauModele = (typeof NIVEAUX_MODELE)[number]

/** Niveau de modèle de chaque usage, choisi par le code (UX-E10-F16). Un usage sans niveau ne compile pas. */
export const NIVEAU_USAGE = {
  brouillon_adr: 'simple', rediger_arbitrage: 'simple',
  lissage_campagne: 'simple', dossier: 'simple', dossier_porte: 'simple', complexite: 'simple', jurisprudence: 'simple',
  qualifier_adherence: 'simple', lecture_ordre: 'simple',
  // Geste de décision (UX-E29) : phrases et lecture d'une phrase d'option ; le code valide tout.
  geste_comprendre: 'simple', geste_options: 'simple', geste_suites: 'simple',
  // Scénarios d'un dossier de porte proposés depuis un pptx ou un échange (UX-E35 § 4.5) : lecture d'un document, le code contrôle chaque scénario ; niveau d'analyse.
  dossier_scenarios: 'analyse',
  // Note de cadrage de la porte B (UX-E40) : lecture d'un document déposé, la personne relit et le code écrit.
  note_cadrage: 'analyse',
  // Mise en page d'un schéma C1/C2 (UX-E22) : le modèle ne propose que des positions, vérifiées par le code.
  schema_mise_en_page: 'simple',
  // Refaire un schéma depuis une image ou une diapositive (UX-E22 § 2.9) : lecture visuelle, niveau d'analyse.
  schema_depuis_image: 'analyse',
  // Deck de la porte B (LLD deck-porte-b) : un appel, tout le contexte transmis par le code ; le niveau `orchestration` est réglé sur Sonnet par déploiement.
  deck_porte_b: 'orchestration',
  conversation: 'orchestration', extraction: 'orchestration', transcription: 'orchestration',
  qualification: 'analyse', noter_application: 'analyse', evaluer_regles: 'analyse', schema: 'analyse',
  // Remplir depuis une source (UX-E13-L3) : le chat désigne la source, un modèle d'analyse la lit (la conversation ne la lit pas elle-même).
  remplir_source: 'analyse', valeur_qualification: 'analyse',
  // Mise à jour en masse depuis une source libre (UX-E13-L5) : le modèle d'analyse ne voit que les en-têtes et un profil par colonne (aucune cellule), un appel par source.
  colonnes_source: 'analyse',
  // Tableau lu cellule par cellule, avec preuve (UX-E13-L6) : un appel de plan par lecture, un appel par paquet de lignes. `colonnes_source` n'est plus appelé (gardé pour les traces passées).
  tableau_plan: 'analyse', tableau_lignes: 'analyse',
} as const satisfies Readonly<Record<UsageAssistant, NiveauModele>>

/** Types d'image que le port porte (les adaptateurs compatibles OpenAI et Anthropic les envoient en blocs image). */
export const TYPES_IMAGE_ASSISTANT = ['image/png', 'image/jpeg'] as const
export type TypeImageAssistant = (typeof TYPES_IMAGE_ASSISTANT)[number]

/** Une donnée fournie au modèle : toujours délimitée, jamais une instruction. */
export type DonneeAssistant = { readonly nom: string; readonly contenu: string }
/**
 * Une image fournie au modèle (lecture visuelle), donnée et non instruction : `{ nom, image: { type, octets } }`. Portée à part des
 * données texte (`DemandeAssistant.images`) pour que les ~60 lecteurs de `.contenu` n'aient pas à distinguer deux formes. Les adaptateurs
 * compatibles OpenAI et Anthropic l'envoient en bloc image ; l'adaptateur « aucun » refuse tout appel (assistant inactif).
 */
export type DonneeImage = { readonly nom: string; readonly image: { readonly type: TypeImageAssistant; readonly octets: Uint8Array } }

export type DemandeAssistant = {
  readonly usage: UsageAssistant
  /** ID de l'objet concerné (pour la trace). */
  readonly objet: string
  readonly donnees: readonly DonneeAssistant[]
  /** Images jointes (usage `schema_depuis_image`) ; absentes pour tous les autres usages. */
  readonly images?: readonly DonneeImage[]
  /** JSON Schema de la sortie attendue (dérivé de zod). */
  readonly schemaSortie: Readonly<Record<string, unknown>>
}

export type ReponseAssistant = {
  /** Texte brut de la réponse : le use case le valide par schéma, il n'est jamais « réparé ». */
  readonly contenu: string
  readonly modele: string
  readonly versionPrompt: string
  readonly jetonsEntree: number
  readonly jetonsSortie: number
  /** Raison d'arrêt annoncée par le fournisseur (`end_turn`, `max_tokens`…), pour le diagnostic. */
  readonly arret?: string
}

export type ErreurAssistant =
  | { readonly code: 'assistant_indisponible' }
  | { readonly code: 'quota_atteint' }
  | { readonly code: 'assistant_erreur'; readonly statut?: number; readonly raison?: string }

/** Seul point d'accès à un LLM. `actif: false` : mode dégradé (aucun appel n'est tenté). */
export interface Assistant {
  readonly actif: boolean
  completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>>
}

export type StatutAppelIa = 'ok' | 'indisponible' | 'quota' | 'erreur' | 'sortie_invalide'

/** Trace d'un appel : modèle, version du prompt, objet, durée, jetons. Jamais le contenu des prompts ni des réponses, jamais la clé. */
export type TraceAppelIa = {
  readonly date: string
  readonly utilisateur: string
  readonly usage: UsageAssistant
  readonly objet: string
  readonly modele: string | null
  readonly versionPrompt: string | null
  readonly dureeMs: number
  readonly jetonsEntree: number
  readonly jetonsSortie: number
  readonly statut: StatutAppelIa
}

export interface JournalIa {
  tracer(trace: TraceAppelIa): Promise<void>
}
