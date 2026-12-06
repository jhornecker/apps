import { champsBudgetInitiative, CHAMPS_CAPACITE, CLES_BUDGET_INITIATIVE, err, EXTENSIONS_PAR_DEFAUT, masquerBudget, masquerCapacite, ok, TYPES_DECISION_BUDGET, typesDecisionDisponibles, typesInstanceDisponibles, type Extension, type Initiative, type Result, type TypeDecision, type TypeInstance } from '@cadre/domaine'
import { z } from 'zod'

/** Extensions actives, portées par les dépendances (défaut : `architecture`, voir l'ADR projet « ID, statuts et séances »). */
export type DepsExtensions = { readonly extensions?: readonly Extension[] | undefined }

export const extensionsActives = (deps: DepsExtensions): readonly Extension[] => deps.extensions ?? EXTENSIONS_PAR_DEFAUT

/** RG-DEC-02 : un type de décision réservé à une extension inactive n'existe pas (`extension_inactive`). */
export const typeDecisionPermis = (deps: DepsExtensions, type: TypeDecision): Result<TypeDecision, { readonly code: 'extension_inactive'; readonly extension: 'architecture' | 'budget' }> =>
  typesDecisionDisponibles(extensionsActives(deps)).includes(type)
    ? ok(type)
    : err({ code: 'extension_inactive', extension: (TYPES_DECISION_BUDGET as readonly string[]).includes(type) ? 'budget' : 'architecture' })

/** RG-DEC-02 : idem pour un type d'instance (`revue_architecture`). */
export const typeInstancePermis = (deps: DepsExtensions, type: TypeInstance): Result<TypeInstance, { readonly code: 'extension_inactive'; readonly extension: 'architecture' }> =>
  typesInstanceDisponibles(extensionsActives(deps)).includes(type) ? ok(type) : err({ code: 'extension_inactive', extension: 'architecture' })

/** L'extension Capacité est-elle active ? (L5-E01 ; inactive par défaut : aucune notion de capacité n'est exposée, RG-CAP-05.) */
export const capaciteActive = (deps: DepsExtensions): boolean => extensionsActives(deps).includes('capacite')

/** Garde de tout use case de l'extension Capacité : sans elle, `extension_inactive` (le type de donnée existe, jamais la fonction). */
export const exigerCapacite = (deps: DepsExtensions): Result<true, { readonly code: 'extension_inactive'; readonly extension: 'capacite' }> =>
  capaciteActive(deps) ? ok(true) : err({ code: 'extension_inactive', extension: 'capacite' })

/** Champs modifiables d'un objet, sans ceux de l'extension Capacité quand elle est inactive. */
export const champsSansCapaciteInactive = (deps: DepsExtensions, champs: readonly string[]): readonly string[] =>
  capaciteActive(deps) ? champs : champs.filter((c) => !(CHAMPS_CAPACITE as readonly string[]).includes(c))

/** L'extension Budget est-elle active ? (UX-E04 ; inactive par défaut : ni exercice ni clé budget n'est exposé.) */
export const budgetActif = (deps: DepsExtensions): boolean => extensionsActives(deps).includes('budget')

/** Garde de tout use case de l'extension Budget : sans elle, `extension_inactive` (le type de donnée existe, jamais la fonction). */
export const exigerBudget = (deps: DepsExtensions): Result<true, { readonly code: 'extension_inactive'; readonly extension: 'budget' }> =>
  budgetActif(deps) ? ok(true) : err({ code: 'extension_inactive', extension: 'budget' })

/** Champs modifiables d'un objet, sans ceux de l'extension Budget quand elle est inactive. */
export const champsSansBudgetInactive = (deps: DepsExtensions, champs: readonly string[]): readonly string[] =>
  budgetActif(deps) ? champs : champs.filter((c) => !(CLES_BUDGET_INITIATIVE as readonly string[]).includes(c))

/** Valeurs vides des champs budget de l'initiative, dérivées du schéma (`champsBudgetInitiative`) : une clé ajoutée y entre d'office. */
const BUDGET_VIDE = z.strictObject(champsBudgetInitiative).parse({})
/** Initiative sans aucune valeur budget (extension Budget inactive : aucune trace). Les clés `CLES_BUDGET_INITIATIVE` reprennent leur valeur vide. */
export const initiativeSansBudget = (i: Initiative): Initiative => ({ ...i, ...BUDGET_VIDE })

/**
 * Point unique du masquage de sortie (« extension inactive, aucune trace ») : retire d'une valeur JSON les clés des extensions inactives.
 * Appelé par l'API (après validation par le schéma de sortie, qui ré-injecterait les valeurs par défaut s'il passait après) et par le
 * registre d'outils du chat et du MCP. Les gardes de use case et `objetVisible` écartent, eux, les objets et fonctions réservés.
 */
export const masquerExtensions = (valeur: unknown, extensions: readonly Extension[]): unknown => {
  const sansCapacite = extensions.includes('capacite') ? valeur : masquerCapacite(valeur)
  return extensions.includes('budget') ? sansCapacite : masquerBudget(sansCapacite)
}
