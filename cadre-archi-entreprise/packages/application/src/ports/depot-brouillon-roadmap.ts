import type { BrouillonRoadmap, Result } from '@cadre/domaine'

export type ErreurBrouillon =
  | { readonly code: 'fichier_invalide'; readonly detail: string }
  | { readonly code: 'version_obsolete' }

/**
 * Le brouillon de roadmap : **un seul document modifiable**, enregistré à chaque geste. `ecrire` ne réussit que si `versionAttendue`
 * est celle du document stocké (0 = aucun document) : deux sessions ne s'écrasent pas en silence. Chaque version remplacée est conservée
 * dans l'historique. `supprimer` retire le brouillon courant (jeté ou validé).
 */
export interface DepotBrouillonRoadmap {
  lire(): Promise<BrouillonRoadmap | undefined>
  ecrire(brouillon: BrouillonRoadmap, versionAttendue: number): Promise<Result<BrouillonRoadmap, ErreurBrouillon>>
  supprimer(): Promise<void>
}
