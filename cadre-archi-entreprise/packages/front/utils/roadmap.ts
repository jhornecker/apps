import type { EtatRoadmapApi } from '~/utils/scenarios'
import type { PrioriteApi } from '~/utils/priorisation'
import type { InsightApi, NiveauApi } from '~/utils/planification'
import { indexTrimestre } from '~/utils/trimestres'

/**
 * Écran de la roadmap (L4-E09) : formes de `GET /roadmap/vues` et aides de présentation. Aucune règle de gestion : le serveur rend les
 * barres, leur rangement, les badges, les losanges, les correspondances et les insights ; ici, de la géométrie et des libellés.
 */
export type MaturiteApi = 'indicative' | 'macro' | 'fermee'
export const MATURITES: readonly MaturiteApi[] = ['indicative', 'macro', 'fermee']

export type LosangeApi = { porte: 'a' | 'b'; etat: 'franchie' | 'prevue'; date: string; mois: number | null }
export type BarreRoadmapApi = {
  initiative: string
  titre: string
  origine: string | null
  maturite: MaturiteApi
  priorite: PrioriteApi
  rang: number | null
  debut: string
  duree: number
  fin: string
  /** Reste à découper de l'initiative (trimestres) : montré à la suite de la barre, en pointillé (lecture seule). */
  reste: number
  ligne: number
  ligneMetro: number
  horsFenetre: boolean
  pointille: boolean
  nonTenu: NiveauApi | null
  adherences: number
  enRelation: boolean
  losanges: readonly LosangeApi[]
}
export type SourceBandeApi = { type: 'scenario'; id: string; statut: string; titre: string } | { type: 'souhaite' } | { type: 'initiatives' }
export type BandeRoadmapApi = {
  portefeuille: string
  source: SourceBandeApi
  elu: string | null
  alerte: 'choix_invalide' | null
  lignes: number
  lignesMetro: number
  horsFenetre: number
  barres: readonly BarreRoadmapApi[]
}
export type EtatCorrespondanceApi = 'non_tenue' | 'classee' | 'tenue' | 'a_surveiller'
export type CorrespondanceApi = {
  cle: string
  fournit: string
  attend: string
  fournitPortefeuille: string
  attendPortefeuille: string
  fournitTitre: string
  attendTitre: string
  source: string
  cible: string
  nature: string
  criticite: string
  etat: EtatCorrespondanceApi
  niveau: NiveauApi | null
  ecartTrimestres: number | null
  ecartMois: number | null
  ecartJours: number | null
  dateTenable: string | null
  margeTrimestres: number | null
  margeMois: number | null
  finFournit: string | null
  debutAttend: string | null
  decision: string | null
}
export type InsightsVuesApi = { bandeau: readonly InsightApi[]; lecture: readonly InsightApi[] }
export type VueRoadmapApi = {
  etat: EtatRoadmapApi
  raisons: { simules: readonly string[]; nonArbitres: readonly string[] }
  composition: { id: string; titre: string } | null
  choix: readonly { portefeuille: string; scenarios: readonly { id: string; titre: string; statut: string }[] }[]
  selection: readonly { portefeuille: string; choix: string }[]
  fenetre: { annee: number; trimestres: readonly string[]; annees: readonly number[] }
  filtres: { origine: string | null; maturite: MaturiteApi | null; priorite: PrioriteApi | null }
  bandes: readonly BandeRoadmapApi[]
  affichees: number
  total: number
  masquees: number
  insights: { simplifiee: InsightsVuesApi; dependances: InsightsVuesApi }
  correspondances: readonly CorrespondanceApi[]
  noeuds: readonly { initiative: string; correspondances: number; adherences: number }[]
  flux: { portefeuilles: readonly string[]; cellules: readonly { fournit: string; attend: string; n: number; nonTenues: number; tenues: number }[]; centre: { portefeuille: string; attend: readonly string[]; attendu: readonly string[] } | null }
}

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
export type LectureRoadmapApi = {
  fenetre: { annee: number; trimestres: readonly string[]; annees: readonly number[] }
  budget: { exercice: string; annee: number; exercices: readonly { id: string; annee: number; statut: string }[]; nonRetenues: boolean; nonRetenuesMasquees: number } | null
  bandes: readonly BandeLectureApi[]
  aDater: readonly ADaterApi[]
  metro: MetroRoadmapApi
  capacitaire: { etp: { exercice: string; campagne: string | null } | null; equipes: readonly { equipe: string | null; trimestres: readonly number[] }[] }
}

/** `capacitaire` relève de l'extension Capacité : elle n'est offerte (et lue dans l'URL) que si l'extension est active. */
export type VueRoadmapEcran = 'simplifiee' | 'dependances' | 'capacitaire'
/** Vues offertes sans extension : Simplifiée et Dépendances (ni onglet ni libellé de capacité). */
export const VUES_ROADMAP: readonly VueRoadmapEcran[] = ['simplifiee', 'dependances']
export const VUES_ROADMAP_AVEC_CAPACITE: readonly VueRoadmapEcran[] = [...VUES_ROADMAP, 'capacitaire']
export const estVueRoadmap = (v: unknown, capacite = false): v is VueRoadmapEcran => typeof v === 'string' && ((capacite ? VUES_ROADMAP_AVEC_CAPACITE : VUES_ROADMAP) as readonly string[]).includes(v)

// --- Géométrie ---------------------------------------------------------------------------------------------------------------

export const NB_TEINTES_PORTEFEUILLE = 6
/** Teinte (1 à 6) d'un portefeuille d'après son rang parmi ceux de la roadmap ; 0 : inconnu. Variables `--portefeuille-N` du thème. */
export const teintePortefeuille = (portefeuilles: readonly string[], code: string): number => {
  const rang = portefeuilles.indexOf(code)
  return rang < 0 ? 0 : (rang % NB_TEINTES_PORTEFEUILLE) + 1
}

/** Position horizontale (en %) d'un nombre de mois depuis le début de la fenêtre. */
export const pourcentMois = (mois: number, nbMois = 24): number => Math.round((mois / nbMois) * 10000) / 100

/** Position horizontale (en %) du début d'un trimestre (ou de sa fin) dans la fenêtre ; `null` hors fenêtre élargie d'un trimestre. */
export const pourcentTrimestre = (fenetre: readonly string[], trimestre: string, fin = false): number | null => {
  const premier = fenetre[0]
  if (premier === undefined) return null
  const x = indexTrimestre(trimestre) - indexTrimestre(premier) + (fin ? 1 : 0)
  return x < 0 || x > fenetre.length ? null : Math.round((x / fenetre.length) * 10000) / 100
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

/** Couleur de la pastille d'état : la maquette montre « simulée » et « non arbitrée » en orange (attente), « officielle » en vert. */
export const couleurEtatRoadmapBarre = (etat: EtatRoadmapApi): 'conforme' | 'attente' => (etat === 'officielle' ? 'conforme' : 'attente')

/** Fraction de la hauteur d'une rangée du plan de métro où passe la ligne d'un tronçon (le tronçon occupe la moitié haute de sa rangée). */
export const FRACTION_LIGNE_METRO = 0.5

export type TraceCorrespondance = {
  cle: string
  /** `rouge` : non tenue ; `vert` : tenue ; `neutre` : classée, à surveiller. */
  ton: 'rouge' | 'vert' | 'neutre'
  /** Abscisses (en % de la fenêtre) de la livraison de celle qui fournit et du démarrage de celle qui attend. */
  x1: number
  x2: number
  /** Rangées globales (à partir de 0) du tronçon qui fournit et de celui qui attend. */
  ligneFournit: number
  ligneAttend: number
  /** Fantôme et ruban d'écart (non tenue seulement) : abscisse de la date tenable. */
  xTenable: number | null
}

/**
 * Tracé d'une correspondance dans la fenêtre : de la **livraison** de la fournisseuse au **démarrage** de celle qui attend. Quand elle
 * n'est pas tenue, aucun trait ne remonte le temps : un trait vertical à la livraison, un ruban d'écart jusqu'à la date tenable.
 * `null` : un des deux tronçons n'est pas affiché ou sort de la fenêtre.
 */
export const traceCorrespondance = (
  c: Pick<CorrespondanceApi, 'cle' | 'etat' | 'dateTenable'>,
  fournit: { fin: string; ligne: number },
  attend: { debut: string; ligne: number },
  fenetre: readonly string[],
): TraceCorrespondance | null => {
  const x1 = pourcentTrimestre(fenetre, fournit.fin, true)
  const x2 = pourcentTrimestre(fenetre, attend.debut)
  if (x1 === null || x2 === null) return null
  const tenable = c.dateTenable === null ? null : pourcentTrimestre(fenetre, c.dateTenable)
  const tonSiTenue = c.etat === 'tenue' ? 'vert' : 'neutre'
  return {
    cle: c.cle, ton: c.etat === 'non_tenue' ? 'rouge' : tonSiTenue, x1, x2,
    ligneFournit: fournit.ligne, ligneAttend: attend.ligne, xTenable: c.etat === 'non_tenue' ? (tenable ?? Math.min(100, x2 + 8)) : null,
  }
}

/**
 * Ordonnée (unités du dessin, 100 par rangée) du palier horizontal d'une correspondance tenue : juste au-dessus de la ligne de celle qui
 * attend (ou en dessous si elle est plus haut que celle qui fournit), assez loin pour laisser passer les étiquettes du tronçon.
 */
export const ordonneePalier = (t: Pick<TraceCorrespondance, 'ligneFournit' | 'ligneAttend'>): number => {
  const yF = Math.round((t.ligneFournit + FRACTION_LIGNE_METRO) * 100)
  const yA = Math.round((t.ligneAttend + FRACTION_LIGNE_METRO) * 100)
  if (t.ligneFournit === t.ligneAttend) return yF + 22
  if (t.ligneAttend > t.ligneFournit) return yA - 40
  return yA + 40
}

/** Chemin (unités du dessin : 800 de large, 100 par rangée) d'une correspondance : orthogonal, jamais en diagonale. */
export const cheminCorrespondance = (t: Pick<TraceCorrespondance, 'ton' | 'x1' | 'x2' | 'ligneFournit' | 'ligneAttend'>): string => {
  const x1 = Math.round(t.x1 * 8)
  const x2 = Math.round(t.x2 * 8)
  const yF = Math.round((t.ligneFournit + FRACTION_LIGNE_METRO) * 100)
  const yA = Math.round((t.ligneAttend + FRACTION_LIGNE_METRO) * 100)
  if (t.ton === 'rouge') return `M ${String(x1)} ${String(yF)} V ${String(yA)}`
  return `M ${String(x1)} ${String(yF)} V ${String(ordonneePalier(t))} H ${String(x2)} V ${String(yA)}`
}
