import type { PrioriteApi } from '~/utils/priorisation'
import type { NiveauApi } from '~/utils/piste'
import { indexTrimestre } from '~/utils/trimestres'

/**
 * Écran de la Roadmap en lecture seule (UX-E12-L2) : formes de `GET /roadmap/vues` et aides de présentation (géométrie, teintes). Aucune règle
 * de gestion : le serveur rend les bandes, les barres, les lots, les points et les liens du métro, les lots par équipe.
 */

// --- Roadmap en lecture seule (UX-E12-L2) : forme de `GET /roadmap/vues` -------------------------------------------------------

export type SituationRoadmapApi = 'retenue' | 'projetee' | 'non_retenue'
export type LotRoadmapApi = {
  lot: string; titre: string; statut: string; equipe: string | null; debut: string; duree: number; fin: string; horsFenetre: boolean
  aLaSuite: boolean; suiteDe: string | null; avantDemarrage: boolean
}
export type LigneRoadmapApi = {
  initiative: string; titre: string; portefeuille: string | null; priorite: PrioriteApi; teinte: number
  debut: string; duree: number; fin: string; horsFenetre: boolean; situation: SituationRoadmapApi | null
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
  nature: string; criticite: string; etat: string; niveau: NiveauApi | null; classee: boolean; ecartTrimestres: number | null; dateTenable: string | null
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

export const VUES_ROADMAP = ['simple', 'detaillee', 'dependances', 'capacitaire'] as const
export type VueRoadmapEcran = (typeof VUES_ROADMAP)[number]
/** Le Capacitaire est toujours offert : sans Capacité ni Budget il ne montre que les lots par équipe. Une vue inconnue se lit comme Simple. */
export const estVueRoadmap = (v: unknown): v is VueRoadmapEcran => typeof v === 'string' && (VUES_ROADMAP as readonly string[]).includes(v)

// --- Géométrie ---------------------------------------------------------------------------------------------------------------

export const NB_TEINTES_PORTEFEUILLE = 6
/** Teinte (1 à 6) d'un portefeuille d'après son rang parmi ceux de la roadmap ; 0 : inconnu. Variables `--portefeuille-N` du thème. */
export const teintePortefeuille = (portefeuilles: readonly string[], code: string): number => {
  const rang = portefeuilles.indexOf(code)
  return rang < 0 ? 0 : (rang % NB_TEINTES_PORTEFEUILLE) + 1
}

/** Rangées (1 à n) de la zone pour chaque bande : la première rangée d'une bande et son nombre de rangées (au moins 1). */
export const rangeesDesBandes = (lignes: readonly number[]): readonly { debut: number; nombre: number }[] => {
  let courant = 1
  return lignes.map((l) => {
    const nombre = Math.max(1, l)
    const r = { debut: courant, nombre }
    courant += nombre
    return r
  })
}

/** Teinte (1 à 6) servie pour chaque portefeuille des lignes : `teinte` est le rang dans l'ordre de la page, déjà calculé par le serveur. */
export const teintesDesBandes = (bandes: readonly BandeLectureApi[]): Readonly<Record<string, number>> =>
  Object.fromEntries(bandes.flatMap((b) => b.lignes.flatMap((l) => (l.portefeuille === null ? [] : [[l.portefeuille, l.teinte] as const]))))

// --- Plan de métro (SVG, unités du dessin de la maquette) -------------------------------------------------------------------

export const METRO_X0 = 150
export const METRO_PAS = 88
export const METRO_LARGEUR = 860
export const METRO_Y0 = 80
export const METRO_ECART_LIGNES = 90
const DECALAGES_RANG = [-14, 14, -36, 36] as const
export const abscisseMetro = (fenetre: readonly string[], trimestre: string): number => METRO_X0 + (indexTrimestre(trimestre) - indexTrimestre(fenetre[0] ?? trimestre)) * METRO_PAS
export const ordonneeLigneMetro = (bande: number): number => METRO_Y0 + bande * METRO_ECART_LIGNES
export const hauteurMetro = (nbBandes: number): number => ordonneeLigneMetro(Math.max(nbBandes, 1) - 1) + 60
/** Décalage vertical d'un point d'après son rang dans le trimestre (le serveur donne le rang ; ici seulement l'écart dessiné). */
export const decalageRang = (rang: number): number => DECALAGES_RANG[rang % DECALAGES_RANG.length] ?? 0
/** Courbe de la flèche d'un lien : de `fournit` vers `attend`. */
export const courbeLien = (x1: number, y1: number, x2: number, y2: number): string => `M${String(x1)} ${String(y1)} C${String(x1 + 40)} ${String(y1)} ${String(x2 - 40)} ${String(y2)} ${String(x2)} ${String(y2)}`
