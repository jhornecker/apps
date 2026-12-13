import type { LigneGeste } from '~/composables/useGrilleGestes'
import type { FicheArbitrageApi } from '~/api/budget.types'
export type { FicheArbitrageApi, EtatArbitrageApi, ApercuArbitrageApi, EtatResteAFaireApi, ApercuResteAFaireApi } from '~/api/budget.types'

/**
 * Fiche d'arbitrage commune (UX-E04-F07) et aperçu d'un geste (F06) : types de `GET /budget/initiatives/:id/fiche-arbitrage` et
 * `.../apercu-arbitrage`. Aucune règle : le serveur calcule, le front affiche ce qu'il reçoit (montants, refus, droits).
 */
export type OngletFiche = 'arbitrer' | 'detail' | 'ajuster'
export const ONGLETS_FICHE: readonly OngletFiche[] = ['arbitrer', 'detail', 'ajuster']
/** `reduire` : ancien code de l'onglet (liens partagés, historique du navigateur), qui ouvre Ajuster (L6). */
export const ongletFiche = (v: unknown): OngletFiche => (v === 'reduire' ? 'ajuster' : (ONGLETS_FICHE.find((o) => o === v) ?? 'arbitrer'))


/** La fiche vue comme une ligne de la grille, pour les mêmes gestes (`useGrilleGestes`) : les droits sont ceux que le serveur annonce. */
export const ligneDeFiche = (f: FicheArbitrageApi): LigneGeste => ({
  initiative: f.initiative,
  empreinte: f.budget.empreinte,
  retenue: f.arbitrage.retenue,
  priorite: f.arbitrage.priorite,
  demarrage: f.arbitrage.demarrage,
  souhaite: f.arbitrage.souhaite,
  modifiable: {
    priorite: f.droits.priorite, prioriteSiRetenue: f.droits.priorite || f.droits.planification, planification: f.droits.planification, statut: f.droits.statut,
    etalement: f.droits.etalement, ajustement: f.droits.ajustement,
  },
})

