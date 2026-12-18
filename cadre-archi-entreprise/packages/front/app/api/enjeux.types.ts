// Types de réponse du domaine « enjeux » (arbre OKR, enjeux servis, matrice des gaps) : déplacés de `utils/` (LLD clients d'API § 2.2). Aucune règle ici.
import type { NomsApi, PersonneApi } from '../utils/personnes'
import type { PrioriteApi } from '../utils/priorisation'

/** Priorité d'un gap (codes du domaine) ; distincte de la priorité P1 à P3 des initiatives. */
export type PrioriteGapApi = 'haute' | 'moyenne' | 'basse'
export type ModeMesure = 'calcule' | 'saisi' | 'jalon'
export type UniteResultat = 'pourcentage' | 'nombre' | 'euros' | 'heures' | 'jours' | 'minutes'
export type CalculApi =
  | { code: 'part_applications_etiquette'; etiquette: string }
  | { code: 'part_applications_hors_support'; critiques: boolean }
  | { code: 'part_applications_conformes'; regle: string }
export type ResultatCleApi = {
  id: string
  code: string
  libelle: string
  mode: ModeMesure
  unite: UniteResultat
  depart: number | null
  actuel: number | null
  cible: number | null
  echeance: string | null
  calcul: CalculApi | null
  /** Pourcentage entier de 0 à 100, ou nul : « à mesurer ». */
  progression: number | null
  misAJourLe: string | null
}
export type AlerteEnjeu = 'non_rattache' | 'sans_resultat_cle' | 'resultat_sans_valeur' | 'sans_gap'
export type EnjeuOperationnelApi = {
  code: string
  id: string
  titre: string
  porteur: PersonneApi | null
  horizon: number | null
  statut: string
  nbGaps: number
  resultatsCles: ResultatCleApi[]
  alertes: AlerteEnjeu[]
}
export type EnjeuStrategiqueApi = { code: string; id: string; titre: string; porteur: PersonneApi | null; horizon: number | null; statut: string; operationnels: EnjeuOperationnelApi[] }
export type ArbreEnjeuxApi = {
  maxStrategiques: number
  strategiques: EnjeuStrategiqueApi[]
  nonRattaches: { id: string; titre: string; statut: string }[]
  /** Noms d'annuaire des porteurs désignés par l'annuaire. */
  noms?: NomsApi
}
/** Enjeux servis par une initiative (`GET enjeux-servis?initiative=`) : lien direct (stratégique ou opérationnel, sans gap obligatoire) ou « via un gap » (calculé, non modifiable ici). Un code nul s'affiche par l'ID. */
export type LigneEnjeuServi = { id: string; code: string | null; titre: string; niveau: 'strategique' | 'operationnel'; statut: string; lien: 'direct' | 'via_gap' }
export type ReponseEnjeuxServis = { lignes: readonly LigneEnjeuServi[] }
/**
 * Matrice des gaps (`GET /matrice-gaps`) : forme que le front lit et critères de l'URL. Aucun calcul métier ici : le serveur filtre, trie,
 * choisit les colonnes, calcule la couverture et la mise en avant ; ce fichier ne fait que passer les critères et regrouper pour l'affichage.
 */
export type NiveauGap = 'reduit' | 'contribue'
export type CouvertureGap = 'couvert' | 'partiel' | 'aucune'
export type GapMatrice = { id: string; titre: string; statut: string; priorite: string; couverture: CouvertureGap; sansInitiative: boolean; cellules: Record<string, NiveauGap> }
export type InitiativeColonne = { id: string; titre: string; statut: string; portefeuille: string | null; priorite: PrioriteApi }
export type MatriceGapsApi = {
  groupes: { enjeu: { id: string; titre: string } | null; gaps: GapMatrice[] }[]
  initiatives: InitiativeColonne[]
  portefeuilles: string[]
  statuts: string[]
  totalInitiatives: number
  alertes: { gapsSansInitiative: string[]; initiativesSansGap: string[]; gapsSurcharges: string[] }
}
