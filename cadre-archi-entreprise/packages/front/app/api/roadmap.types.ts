// Types de réponse du domaine « roadmap » (`GET /roadmap/vues`) : déplacés de `utils/roadmap.ts` (LLD clients d'API § 2.2). Aucune règle ici.
import type { NiveauApi } from '~/utils/piste'
import type { ChoixEquipeApi, EquipeLueApi } from '~/utils/equipes'
import type { PrioriteApi } from '~/utils/priorisation'

export type SituationRoadmapApi = 'retenue' | 'projetee' | 'non_retenue'
export type LotRoadmapApi = {
  lot: string; titre: string; statut: string; equipe: string | null; debut: string; duree: number; fin: string; horsFenetre: boolean
  aLaSuite: boolean; suiteDe: string | null; avantDemarrage: boolean
}
export type LigneRoadmapApi = {
  initiative: string; titre: string; portefeuille: string | null; priorite: PrioriteApi; teinte: number
  debut: string; duree: number; fin: string; horsFenetre: boolean; situation: SituationRoadmapApi | null
  montantExercice: number | null
  montantTotal: number | null
  dependances: { nombre: number; niveau: NiveauApi } | null
  lots: readonly LotRoadmapApi[]
}
export type BandeLectureApi = { genre: 'portefeuille' | 'priorite'; code: string | null; lignes: readonly LigneRoadmapApi[] }
export type ADaterApi = { initiative: string; titre: string; portefeuille: string | null; priorite: PrioriteApi; dateSouhaitee: string | null; situation: SituationRoadmapApi | null }
export type NoeudMetroApi = {
  noeud: string; initiative: string; lot: string | null; titre: string; equipe: string | null
  debut: string; duree: number; fin: string; horsFenetre: boolean; avantDemarrage: boolean
  /** Rang parmi les points du même portefeuille au même trimestre : décalage vertical. */
  rang: number
  nonTenu: NiveauApi | null
}
/** `attend` dépend de `fournit` (flèche de `fournit` vers `attend`) ; `fournit` nul : cible sans point (orpheline, décision, non datée). */
export type LienMetroApi = {
  id: string; attend: string; attendTitre: string; fournit: string | null; cible: string; cibleTitre: string | null
  nature: string; criticite: string; etat: string; niveau: NiveauApi | null; ecartTrimestres: number | null; dateTenable: string | null
}
export type MetroRoadmapApi = {
  bandes: readonly { portefeuille: string | null; noeuds: readonly NoeudMetroApi[] }[]
  liens: readonly LienMetroApi[]
}
/** Un trimestre d'une équipe : charge et capacité en ETP, taux entier et niveau, tous calculés par le serveur ; capacité, taux et niveau nuls sans équipe. */
export type CelluleChargeApi = { charge: number; capacite: number | null; pourcentage: number | null; niveau: 'normal' | 'orange' | 'rouge' | null }
export type LigneEquipeRoadmapApi = { equipe: string; libelle: string; portefeuille: string | null; personnes: number; active: boolean; trimestres: readonly CelluleChargeApi[] }
export type GroupeCapaciteApi = { portefeuille: string | null; libelle: string | null; capacite: number; trimestres: readonly CelluleChargeApi[]; equipes: readonly LigneEquipeRoadmapApi[] }
export type CapacitaireApi = {
  etp: { exercice: string; campagne: string | null } | null
  groupes: readonly GroupeCapaciteApi[]
  sansEquipe: readonly CelluleChargeApi[] | null
  nonReconnues: readonly { texte: string; trimestres: readonly CelluleChargeApi[] }[]
}
export type LectureRoadmapApi = {
  fenetre: { annee: number; trimestres: readonly string[]; annees: readonly number[] }
  budget: { exercice: string; annee: number; exercices: readonly { id: string; annee: number; statut: string }[]; nonRetenues: boolean; nonRetenuesMasquees: number } | null
  bandes: readonly BandeLectureApi[]
  aDater: readonly ADaterApi[]
  metro: MetroRoadmapApi
  capacitaire: CapacitaireApi
}
/** Forme de `GET /objets/:id/lots` telle que le front la lit (le contrat complet est côté API). */
export type LienLotApi =
  | { type: 'touche'; cible: string; nature: string }
  | { type: 'depend_de'; cible: string; nature: string; criticite: string; justification: string | null; livrableAttendu: string | null }
export type PeriodeApi = { debut: string; fin: string }
export type LotInitApi = {
  id: string; titre: string; statut: string; livrables: string | null; dureeTrimestres: number | null; liens: readonly LienLotApi[]
  statutsAtteignables: readonly string[]; supprimable: boolean; alertes: readonly string[]; periode: PeriodeApi | null
  /** UX-E12-L1 et L2 : trimestre saisi (`null` : à la suite), équipe, lot précédent d'un lot « à la suite » (`null` : il suit le démarrage de l'initiative). */
  demarrage?: string | null; equipe?: string | null; suiteDe?: string | null
  /** Équipe propre du lot (déclarée ou ancien texte non reconnu) et équipe qui le porte (la sienne, sinon celle de l'initiative). */
  equipePropre?: EquipeLueApi | null; equipeEffective?: EquipeLueApi | null
  taille?: string | null; chargeJh?: number | null; budget?: number | null; confiance?: string | null
  alertesDependances?: readonly { code: string; niveau: 'rouge' | 'orange'; cible: string }[]
}
export type ConsolidationApi = {
  lots: readonly { id: string | null; statut: string; implicite: boolean; periode: PeriodeApi | null; alerte: string | null }[]
  implicite: boolean; periode: PeriodeApi | null; avancement: { livres: number; total: number }
  etat: 'non_demarree' | 'en_cours' | 'livree'; alerte: 'orange' | 'rouge' | null
}
export type LotsInitiativeApi = { initiative: string; etape: string; modifiable: boolean; demarrage: string | null; dureeTrimestres: number | null; minimum: number; reste: number; lots: readonly LotInitApi[]; consolidation: ConsolidationApi
  /** Équipe affectée à l'initiative (ses lots en héritent) et équipes proposées à la saisie, groupées par le serveur. */
  equipeInitiative?: EquipeLueApi | null; choixEquipes?: readonly ChoixEquipeApi[]
  /** Capacité active : un lot peut porter des jours estimés. */
  estimationJours?: boolean
}

/** Ligne de la liste des lots (`GET /lots`) : tous les lots de toutes les initiatives. */
export type LigneLotApi = { id: string; parent: string; titre: string; statut: string }
/** Champs d'un lot à écrire (`ajouterLot`, `modifierLot`) ; `null` efface, une clé absente est inchangée. `chargeJh` n'est envoyé que si la capacité l'offre. */
export type ChampsLot = {
  titre?: string; livrables?: string | null; dureeTrimestres?: number | null; liens?: readonly LienLotApi[]
  demarrage?: string | null; equipe?: string | null; chargeJh?: number | null
}
