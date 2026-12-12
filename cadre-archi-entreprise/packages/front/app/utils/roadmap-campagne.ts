import type { SegmentBarre } from '~/utils/barres-empilees'
import { indexTrimestre, trimestreDepuisIndex } from '~/utils/trimestres'

/**
 * Roadmap pendant la campagne (UX-E04-F09) : types des trois lectures (`GET /budget/exercices/:id/roadmap`, `roadmap-budget`, `roadmap-capacitaire`) et de la
 * proposition de lissage. Aucune règle : les montants, les ETP, les écarts, les dépassements et les décalages viennent du serveur ; ici on traduit un
 * geste (déplacer de n trimestres) en trimestre cible.
 */

export type BlocCampagneApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  priorite: 'p1' | 'p2' | 'p3'
  reliquat: boolean
  datee: boolean
  etalee: boolean
  ajustee: boolean
  debut: string
  fin: string
  colonne: number
  etendue: number
  coupeAvant: boolean
  coupeApres: boolean
  buildExercice: number
  totalExercice: number
  coutTotalAlloue: number
  coutTotalDemande: number
  report: number
  chargeInterneJhExercice: number
  dependancesNonTenues: readonly string[]
  annotation: string | null
  empreinte: string
  deplacable: boolean
  /** UX-E04-F18 : retenue sur l'exercice (bloc plein) ; sinon projetée (contour), ou « à placer » si `datee` est faux. */
  retenue: boolean
}
/** UX-E04-F18 (V18-4) : en-tête de pilotage d'une bande de portefeuille ; nul pour « sans portefeuille » et sans campagne. */
export type EnteteBandeApi = { initiatives: number; enveloppe: number | null; engage: number; projete: number; atterrissage: number; ecart: number | null }
export type BandeCampagneApi = { portefeuille: string | null; aPlacer: number; sansDate: number; entete: EnteteBandeApi | null; blocs: readonly BlocCampagneApi[] }
/** UX-E04-F18 (V18-2) : campagne servie avec la lecture (trimestres en évidence, portefeuilles d'une période). */
export type CampagneRoadmapApi = { campagne: string; nature: 'annuelle' | 'periode'; trimestres: readonly string[]; portefeuilles: readonly string[] }
export type RoadmapCampagneApi = { exercice: string; trimestres: readonly string[]; bandes: readonly BandeCampagneApi[]; campagne: CampagneRoadmapApi | null }

/** Infobulle et segments d'un trimestre (L6) : servis par le domaine, le front n'additionne, ne trie et ne filtre rien. */
export type SegmentTrimestreApi = { cle: string; genre: 'portefeuille' | 'reliquats' | 'projetees' | 'run'; portefeuille: string | null; teinte: number; valeur: number }
export type LigneInfobulleApi = { initiative: string; titre: string; valeur: number; reliquat: boolean; projetee: boolean; nature: string | null }
export type GroupeInfobulleApi = { portefeuille: string | null; teinte: number; valeur: number; lignes: readonly LigneInfobulleApi[] }
export type LigneGlobaleApi = { cle: 'run_induit' | 'accompagnement' | 'transverse'; code: string | null; valeur: number; compte: boolean; capacite: number | null; lignes: readonly LigneInfobulleApi[] }
export type InfobulleTrimestreApi = {
  /** `ecart` = total − référence (audit L11, M4) : positif au-delà du repère ou de la capacité. */
  total: number; reference: number | null; ecart: number | null; groupes: readonly GroupeInfobulleApi[]; global: readonly LigneGlobaleApi[]
  /** UX-E04-F18 (V18-5) : part des projetées (annuelle) ; nulle ailleurs. */
  projete: number | null
}
export type EntreeLegendeApi = { portefeuille: string | null; teinte: number }
export type TrimestreBudgetApi = {
  trimestre: string
  dansExercice: boolean
  runInduit: number
  total: number
  segments: readonly SegmentTrimestreApi[]
  infobulle: InfobulleTrimestreApi
}
/** UX-E04-F18 (V18-6) : portefeuille × trimestre, consommation des retenues face à la base du trimestre. */
export type CaseTableauTrimestresApi = { montant: number; reference: number | null; depasse: boolean }
export type LigneTableauTrimestresApi = { portefeuille: string | null; enveloppe: number | null; trimestres: readonly CaseTableauTrimestresApi[]; total: number }
export type RoadmapBudgetApi = {
  exercice: string
  trimestres: readonly TrimestreBudgetApi[]
  /** Repère de chaque trimestre de l'horizon (base + reliquats du trimestre), nul hors exercice ou sans base. */
  reperes: readonly (number | null)[]
  campagne: CampagneRoadmapApi | null
  tableauTrimestres: { portefeuilles: readonly LigneTableauTrimestresApi[]; total: LigneTableauTrimestresApi }
  /** `engageSuivant` : report des seules retenues sur l'exercice suivant (`anneeSuivante`), sans projetées ni run. */
  lecture: { pic: { trimestre: string; montant: number } | null; moyenne: number; engageSuivant: number; anneeSuivante: number }
  legende: readonly EntreeLegendeApi[]
}

export type SerieChargeApi = {
  portefeuille: string | null
  /** Repère de la série : la plus forte capacité staffée de l'horizon ; celle de chaque trimestre est dans `trimestres[].capaciteEtp` (équipes du Paramétrage). */
  capaciteEtp: number | null
  /**
   * `excedent` : arrondi − capacité (nul sans capacité) ; annuelle : `besoin` ne compte que les retenues, `projete` les projetées (nul ailleurs) et
   * `depasseAvecProjetees` dit si l'arrondi de besoin + projetées dépasse la capacité (audit L11, M2).
   */
  trimestres: readonly {
    trimestre: string; besoin: number; arrondi: number; capaciteEtp: number | null; depasse: boolean; excedent: number | null; projete: number | null; depasseAvecProjetees: boolean
    variation: 'montee' | 'descente' | null
  }[]
  /** Seul le pic sert à l'écran (proposition de lissage) ; le serveur sert les autres statistiques pour l'écran Capacitaire du Roadmap. */
  stats: { pic: number }
}
export type RoadmapCapacitaireApi = {
  exercice: string
  series: readonly SerieChargeApi[]
  barres: readonly { trimestre: string; segments: readonly SegmentTrimestreApi[]; infobulle: InfobulleTrimestreApi }[]
  legende: readonly EntreeLegendeApi[]
  total: SerieChargeApi
  sansCompensation: readonly { trimestre: string; surcharges: readonly string[]; sousCharges: readonly string[] }[]
  transverses: readonly { code: string; pourcentage: number; capaciteEtp: number | null; charge: readonly number[]; chargeArrondie: readonly number[]; depasse: readonly boolean[] }[]
  plafondMonteePct: number
  droits: { lisser: boolean }
  campagne: CampagneRoadmapApi | null
  lecture: { pic: { trimestre: string; besoin: number } | null; moyenne: number; engageSuivant: number; anneeSuivante: number }
}

export type DecalageApi = { initiative: string; de: string; a: string }
export type PropositionLissageApi = {
  exercice: string
  decalages: readonly DecalageApi[]
  avant: readonly SerieChargeApi[]
  apres: readonly SerieChargeApi[]
  restants: readonly { portefeuille: string; trimestres: readonly string[]; raison: 'aucun_candidat' | 'aucun_gain' | 'limite_atteinte' }[]
}
export type ResultatProposerLissageApi = { proposition: PropositionLissageApi; empreintes: Readonly<Record<string, string>>; commentaire: string | null; genereParAssistant: boolean }

/** Trimestre cible d'un déplacement de `ecart` trimestres ; `null` s'il sort de l'horizon reçu (aucun dépôt hors de la piste). */
export const trimestreCible = (horizon: readonly string[], debut: string, ecart: number): string | null => {
  const premier = horizon[0]
  const dernier = horizon[horizon.length - 1]
  if (premier === undefined || dernier === undefined || ecart === 0) return null
  const cible = indexTrimestre(debut) + ecart
  if (cible < indexTrimestre(premier) || cible > indexTrimestre(dernier)) return null
  return trimestreDepuisIndex(cible)
}

/** Paramètre `campagne` des trois lectures (F18, V18-1) : vide sans campagne. */
export const requeteCampagne = (campagne: string | null): string => (campagne === null ? '' : `?${new URLSearchParams({ campagne }).toString()}`)

/**
 * Segments du serveur vers ceux du graphique : un portefeuille, ses reliquats (hachurés) et ses projetées (clair, F18) partagent la teinte et le groupe du tableau équivalent.
 */
export const segmentsBarre = (
  segments: readonly SegmentTrimestreApi[], nom: (code: string | null) => string, libelleReliquats: (portefeuille: string) => string, libelleRun: string,
  libelleProjetees: (portefeuille: string) => string = libelleReliquats,
): SegmentBarre[] => segments.map((s): SegmentBarre => {
  const groupe = s.portefeuille ?? '_'
  if (s.genre === 'run') return { cle: s.cle, libelle: libelleRun, valeur: s.valeur, genre: 'run' }
  if (s.genre === 'projetees') return { cle: s.cle, libelle: libelleProjetees(nom(s.portefeuille)), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, clair: true, groupe }
  if (s.genre === 'reliquats') return { cle: s.cle, libelle: libelleReliquats(nom(s.portefeuille)), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, hachure: true, groupe }
  return { cle: s.cle, libelle: nom(s.portefeuille), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, groupe }
})
