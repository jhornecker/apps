import type { VueSanteApi } from '~/utils/sante'
import type { TransportApi } from './transport'

/** Client d'API de l'observabilité (santé de l'outil, L5-E02) : seul endroit où ce chemin est écrit. */
export const PREFIXES = ['observabilite/'] as const

export const creerApiSante = (t: TransportApi) => ({
  /** `fenetre` : durée de la fenêtre de mesure en minutes (15, 60 ou 1440). */
  lireSante: (e: { fenetre: number }): Promise<VueSanteApi> => t.lire<VueSanteApi>(`observabilite/sante?fenetre=${String(e.fenetre)}`),
})
export type ApiSante = ReturnType<typeof creerApiSante>
export const useApiSante = (): ApiSante => creerApiSante(useApi())
