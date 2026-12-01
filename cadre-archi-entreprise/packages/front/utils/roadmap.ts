import type { InsightApi, NiveauApi, TrimestreApi } from '~/utils/planification'

/**
 * Écran de la roadmap (L4-E09) : formes de `GET /roadmap/vues` et aides de présentation. Aucune règle de gestion : le serveur rend les
 * barres, leur rangement, les badges, les losanges, les correspondances et les insights ; ici, de la géométrie et des libellés.
 */
export type EtatRoadmapApi = 'officielle' | 'simulee' | 'non_arbitree'
export type MaturiteApi = 'indicative' | 'macro' | 'fermee'
export const MATURITES: readonly MaturiteApi[] = ['indicative', 'macro', 'fermee']

export type LosangeApi = { porte: 'a' | 'b'; etat: 'franchie' | 'prevue'; date: string; mois: number | null }
export type BarreRoadmapApi = {
  initiative: string
  titre: string
  origine: string | null
  maturite: MaturiteApi
  debut: TrimestreApi
  duree: number
  fin: TrimestreApi
  ligne: number
  ligneMetro: number
  horsFenetre: boolean
  pointille: boolean
  nonTenu: NiveauApi | null
  adherences: number
  enRelation: boolean
  losanges: readonly LosangeApi[]
}
export type SourceBandeApi = { type: 'scenario'; id: string; statut: string; titre: string } | { type: 'souhaite' }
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
  dateTenable: TrimestreApi | null
  margeTrimestres: number | null
  margeMois: number | null
  finFournit: TrimestreApi | null
  debutAttend: TrimestreApi | null
  decision: string | null
}
export type InsightsVuesApi = { bandeau: readonly InsightApi[]; lecture: readonly InsightApi[] }
export type VueRoadmapApi = {
  etat: EtatRoadmapApi
  raisons: { simules: readonly string[]; nonArbitres: readonly string[] }
  composition: { id: string; titre: string } | null
  choix: readonly { portefeuille: string; scenarios: readonly { id: string; titre: string; statut: string }[] }[]
  selection: readonly { portefeuille: string; choix: string }[]
  fenetre: { annee: number; trimestres: readonly TrimestreApi[]; annees: readonly number[] }
  filtres: { origine: string | null; maturite: MaturiteApi | null }
  bandes: readonly BandeRoadmapApi[]
  affichees: number
  total: number
  masquees: number
  insights: { simplifiee: InsightsVuesApi; dependances: InsightsVuesApi }
  correspondances: readonly CorrespondanceApi[]
  noeuds: readonly { initiative: string; correspondances: number; adherences: number }[]
  flux: { portefeuilles: readonly string[]; cellules: readonly { fournit: string; attend: string; n: number; nonTenues: number; tenues: number }[]; centre: { portefeuille: string; attend: readonly string[]; attendu: readonly string[] } | null }
}

export type VueRoadmapEcran = 'simplifiee' | 'dependances'
/**
 * Vues offertes : Simplifiée et Dépendances. La vue Capacitaire relève de l'extension Capacité (lot 5, après L5-E01-F02) : elle n'est
 * pas dans cette liste, donc ni onglet ni libellé tant que l'extension n'existe pas (la maquette la montre parce que l'extension y est active).
 */
export const VUES_ROADMAP: readonly VueRoadmapEcran[] = ['simplifiee']
export const estVueRoadmap = (v: unknown): v is VueRoadmapEcran => typeof v === 'string' && (VUES_ROADMAP as readonly string[]).includes(v)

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
export const pourcentTrimestre = (fenetre: readonly TrimestreApi[], trimestre: TrimestreApi, fin = false): number | null => {
  const premier = fenetre[0]
  if (premier === undefined) return null
  const index = (t: TrimestreApi): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
  const x = index(trimestre) - index(premier) + (fin ? 1 : 0)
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
