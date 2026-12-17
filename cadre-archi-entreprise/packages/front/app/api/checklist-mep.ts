import type { ModeleChecklistMepApi, PointChecklistApi, VueChecklistMepApi } from './checklist-mep.types'
import type { TransportApi } from './transport'

/** Client d'API de la checklist du comité de mise en production (UX-E37) : seul endroit où `settings/production-checklist` et ses commandes sont écrits. */
export const PREFIXES = ['settings/production-checklist'] as const

export const creerApiChecklistMep = (t: TransportApi) => ({
  lireChecklistMep: (): Promise<VueChecklistMepApi> => t.lire<VueChecklistMepApi>('settings/production-checklist'),
  modifierChecklistMep: (e: { points: PointChecklistApi[] }): Promise<ModeleChecklistMepApi> => t.ecrire<ModeleChecklistMepApi>('commandes/modifierChecklistMep', 'POST', e),
  reinitialiserChecklistMep: (): Promise<ModeleChecklistMepApi> => t.ecrire<ModeleChecklistMepApi>('commandes/reinitialiserChecklistMep', 'POST', {}),
})
export type ApiChecklistMep = ReturnType<typeof creerApiChecklistMep>
export const useApiChecklistMep = (): ApiChecklistMep => creerApiChecklistMep(useApi())
