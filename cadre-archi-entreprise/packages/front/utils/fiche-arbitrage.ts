import type { LigneGeste } from '~/composables/useGrilleGestes'
import type { LectureMontantsInitiativeApi } from '~/utils/budget'
import type { AlerteLigneApi, PrioriteGrille, StatutBudgetGrille } from '~/utils/grille'
import type { NiveauValeurApi } from '~/utils/valeur'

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
    /** Coût total ajusté (le serveur le dit, arrondi compris) : la carte d'ajustement reste visible en lecture. */
    ajuste: boolean
    annotation: string | null
    alertes: readonly AlerteLigneApi[]
    dependancesNonTenues: readonly string[]
  }
  lots: readonly { id: string; titre: string; statut: string; dureeTrimestres: number | null }[]
  options: { demarrages: readonly string[]; durees: readonly number[] }
  droits: { priorite: boolean; planification: boolean; statut: boolean; etalement: boolean; ajustement: boolean; annotation: boolean; chiffrage: boolean; resteAFaire: boolean }
  /** UX-E04-F20 : cases Retenue (campagne désignée) et Projetée (annuelle), leurs droits, atterrissage de l'exercice. */
  campagne: { retenueDans: string | null; projetee: boolean; droits: { retenir: boolean; projeter: boolean }; atterrissage: { total: number | null; ecart: number | null } }
  /** UX-E08-F04 (RG-CXV-14) : niveau de valeur (valeur au dixième, quatre notes, comptées), ligne « Valeur » de l'onglet Détail. */
  valeur: NiveauValeurApi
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

export const urlFiche = (id: string, exercice: string, campagne: string | null = null): string =>
  `budget/initiatives/${encodeURIComponent(id)}/fiche-arbitrage?exercice=${encodeURIComponent(exercice)}${campagne === null ? '' : `&campagne=${encodeURIComponent(campagne)}`}`
export const urlApercu = (id: string, exercice: string, hypothese: { build?: number | null; coutTotal?: number }): string => {
  const p = new URLSearchParams({ exercice })
  if (hypothese.build !== undefined && hypothese.build !== null) p.set('build', String(hypothese.build))
  if (hypothese.coutTotal !== undefined) p.set('coutTotal', String(hypothese.coutTotal))
  return `budget/initiatives/${encodeURIComponent(id)}/apercu-arbitrage?${p.toString()}`
}

/** Revue du reste à faire (UX-E04-F14, onglet Ajuster de F20) : réponse de `GET /budget/initiatives/:id/reste-a-faire`, jamais recalculée ici. */
export type EtatResteAFaireApi = { coutTotal: number; partAnterieure: number; buildExercice: number; report: number; fin: string | null }
export type ApercuResteAFaireApi = {
  initiative: string
  exercice: string
  arrete: string
  passe: number
  dontAnterieur: number
  coutTotal: number
  resteAuBudget: number
  resteAFaire: number
  dureeRestante: number
  dureeParDefaut: number
  dureeMax: number
  debutReste: string
  parTrimestre: number
  featuresLivreesPct: number | null
  coutTotalRevu: number
  ecart: number
  /** Coût revu égal au coût alloué à l'euro près ; hausse d'au moins un euro (serveur). */
  inchange: boolean
  hausse: boolean
  /** Durées restantes proposées (1 à `dureeMax`, F14 Q3) et leur écart à la durée par défaut, rendus par le serveur. */
  durees: readonly { duree: number; ecart: number }[]
  dejaRevue: boolean
  avant: EtatResteAFaireApi
  apres: EtatResteAFaireApi
  refus: string | null
}
export const urlResteAFaire = (id: string, exercice: string, hypothese: { resteAFaire?: number; duree?: number }): string => {
  const p = new URLSearchParams({ exercice })
  if (hypothese.resteAFaire !== undefined) p.set('resteAFaire', String(hypothese.resteAFaire))
  if (hypothese.duree !== undefined) p.set('duree', String(hypothese.duree))
  return `budget/initiatives/${encodeURIComponent(id)}/reste-a-faire?${p.toString()}`
}
