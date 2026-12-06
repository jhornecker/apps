import type { LigneGeste } from '~/composables/useGrilleGestes'
import type { LectureMontantsInitiativeApi } from '~/utils/budget'
import type { AlerteLigneApi, PrioriteGrille, StatutBudgetGrille } from '~/utils/grille'

/**
 * Fiche d'arbitrage commune (UX-E04-F07) et aperçu d'un geste (F06) : types de `GET /budget/initiatives/:id/fiche-arbitrage` et
 * `.../apercu-arbitrage`. Aucune règle : le serveur calcule, le front affiche ce qu'il reçoit (montants, refus, droits).
 */
export type OngletFiche = 'arbitrer' | 'detail' | 'ajuster'
export const ONGLETS_FICHE: readonly OngletFiche[] = ['arbitrer', 'detail', 'ajuster']
/** `reduire` : ancien code de l'onglet (liens partagés, historique du navigateur), qui ouvre Ajuster (L6). */
export const ongletFiche = (v: unknown): OngletFiche => (v === 'reduire' ? 'ajuster' : (ONGLETS_FICHE.find((o) => o === v) ?? 'arbitrer'))

export type FicheArbitrageApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  exercice: string
  budget: LectureMontantsInitiativeApi
  arbitrage: {
    reliquat: boolean
    retenue: boolean
    priorite: PrioriteGrille
    rang: number | null
    statutBudget: StatutBudgetGrille
    demarrage: string | null
    souhaite: string | null
    dureeReference: number
    dureeEffective: number
    etalee: boolean
    buildExercice: number
    buildNominalExercice: number
    plafondBuildExercice: number
    report: number
    annotation: string | null
    alertes: readonly AlerteLigneApi[]
    dependancesNonTenues: readonly string[]
  }
  lots: readonly { id: string; titre: string; statut: string; dureeTrimestres: number | null }[]
  options: { demarrages: readonly string[]; durees: readonly number[] }
  droits: { priorite: boolean; planification: boolean; statut: boolean; etalement: boolean; ajustement: boolean; annotation: boolean; chiffrage: boolean }
}

export type EtatArbitrageApi = {
  coutTotalDemande: number
  coutTotalAlloue: number
  partAnterieure: number
  buildExercice: number
  buildNominalExercice: number
  plafondBuildExercice: number
  report: number
  runExercice: number
  totalExercice: number
  dureeReference: number
  dureeEffective: number
  etalee: boolean
  debutEffectif: string | null
  finEffective: string | null
}
export type ApercuArbitrageApi = { avant: EtatArbitrageApi; apres: EtatArbitrageApi; refus: string | null }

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

export const urlFiche = (id: string, exercice: string): string => `budget/initiatives/${encodeURIComponent(id)}/fiche-arbitrage?exercice=${encodeURIComponent(exercice)}`
export const urlApercu = (id: string, exercice: string, hypothese: { build?: number | null; coutTotal?: number }): string => {
  const p = new URLSearchParams({ exercice })
  if (hypothese.build !== undefined && hypothese.build !== null) p.set('build', String(hypothese.build))
  if (hypothese.coutTotal !== undefined) p.set('coutTotal', String(hypothese.coutTotal))
  return `budget/initiatives/${encodeURIComponent(id)}/apercu-arbitrage?${p.toString()}`
}
