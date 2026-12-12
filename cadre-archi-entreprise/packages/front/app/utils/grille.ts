/**
 * Types communs des gestes d'arbitrage (UX-E04-F05, F06), partagés par la grille de campagne (F17), la fiche latérale et le lissage. L'ancienne grille d'exercice
 * (critères, colonnes, sélection) est retirée en L10 : la grille de campagne est dans `utils/grille-campagne.ts`.
 */

export type PrioriteGrille = 'p1' | 'p2' | 'p3'
export type StatutBudgetGrille = 'entrant_roadmap' | 'qualifiee' | 'engagee' | 'non_retenue'
export type AlerteLigneApi = 'p1_non_qualifiee' | 'datee_sans_p1' | 'dependance_non_tenue' | 'lots_sur_non_retenue'

/** Ce que les gestes d'une ligne lisent (`useGrilleGestes`) : identité, empreinte, priorité, démarrage et droits annoncés par le serveur. */
export type LigneGrilleApi = {
  initiative: string
  empreinte: string
  retenue: boolean
  priorite: PrioriteGrille
  demarrage: string | null
  souhaite: string | null
  modifiable: { priorite: boolean; prioriteSiRetenue: boolean; planification: boolean; statut: boolean; etalement: boolean; ajustement: boolean }
}

export type RefusArbitrageApi = { initiative: string; code: string; champ?: string }
export type ResultatArbitrageApi = { appliquees: readonly string[]; refusees: readonly RefusArbitrageApi[] }
