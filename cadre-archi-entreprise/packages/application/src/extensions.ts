import { err, EXTENSIONS_PAR_DEFAUT, ok, typesDecisionDisponibles, typesInstanceDisponibles, type Extension, type Result, type TypeDecision, type TypeInstance } from '@cadre/domaine'

/** Extensions actives, portées par les dépendances (défaut : `architecture`, voir l'ADR projet « ID, statuts et séances »). */
export type DepsExtensions = { readonly extensions?: readonly Extension[] | undefined }

export const extensionsActives = (deps: DepsExtensions): readonly Extension[] => deps.extensions ?? EXTENSIONS_PAR_DEFAUT

/** RG-DEC-02 : un type de décision réservé à une extension inactive n'existe pas (`extension_inactive`). */
export const typeDecisionPermis = (deps: DepsExtensions, type: TypeDecision): Result<TypeDecision, { readonly code: 'extension_inactive'; readonly extension: 'architecture' }> =>
  typesDecisionDisponibles(extensionsActives(deps)).includes(type) ? ok(type) : err({ code: 'extension_inactive', extension: 'architecture' })

/** RG-DEC-02 : idem pour un type d'instance (`revue_architecture`). */
export const typeInstancePermis = (deps: DepsExtensions, type: TypeInstance): Result<TypeInstance, { readonly code: 'extension_inactive'; readonly extension: 'architecture' }> =>
  typesInstanceDisponibles(extensionsActives(deps)).includes(type) ? ok(type) : err({ code: 'extension_inactive', extension: 'architecture' })
