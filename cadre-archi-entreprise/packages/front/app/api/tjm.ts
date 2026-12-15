import type { EntreeTjmGlobal, EntreeTjmSurcharge, LectureTjmApi, NatureTjm, SurchargeTjmApi, TjmGlobalApi, ValorisationApi } from './tjm.types'
import type { TransportApi } from './transport'

/**
 * Client d'API du TJM moyen interne et externe (UX-E34) : lecture des trois niveaux (global, portefeuille, équipe) avec valeurs résolues et origine, écritures
 * réservées à l'architecte, valorisation d'une charge en jours. Seul endroit où ces chemins et ces commandes sont écrits. Les écritures passent par les commandes
 * (`PATCH daily-rates`, `PATCH portfolios/{code}/daily-rates`, `PATCH teams/{code}/daily-rates`) ; le geste « hériter » de l'exercice est une commande du budget.
 */
export const PREFIXES = ['daily-rates'] as const

export const creerApiTjm = (t: TransportApi) => ({
  lireTjm: (): Promise<LectureTjmApi> => t.lire<LectureTjmApi>('daily-rates'),
  definirTjmGlobal: (e: EntreeTjmGlobal): Promise<TjmGlobalApi> => t.ecrire<TjmGlobalApi>('commandes/definirTjmGlobal', 'POST', e),
  definirTjmPortefeuille: (e: EntreeTjmSurcharge): Promise<SurchargeTjmApi> => t.ecrire<SurchargeTjmApi>('commandes/definirTjmPortefeuille', 'POST', e),
  definirTjmEquipe: (e: EntreeTjmSurcharge): Promise<SurchargeTjmApi> => t.ecrire<SurchargeTjmApi>('commandes/definirTjmEquipe', 'POST', e),
  /** L'exercice ouvert que la conversion a figé hérite du Paramétrage courant (verrou optimiste par l'empreinte de la dernière lecture). */
  heriterTjmExercice: (e: { id: string; empreinte: string }): Promise<void> => t.ecrire<undefined>('commandes/heriterTjmExercice', 'POST', e),
  valoriserCharge: (e: { jours: number; nature: NatureTjm; portefeuille?: string; equipe?: string }): Promise<ValorisationApi> => {
    const q = new URLSearchParams({ jours: String(e.jours), nature: e.nature })
    if (e.portefeuille !== undefined) q.set('portefeuille', e.portefeuille)
    if (e.equipe !== undefined) q.set('equipe', e.equipe)
    return t.lire<ValorisationApi>(`daily-rates/valuation?${q.toString()}`)
  },
})
export type ApiTjm = ReturnType<typeof creerApiTjm>
export const useApiTjm = (): ApiTjm => creerApiTjm(useApi())
