import type { EtapeEvaluation, GrapheApi } from '~/api/evaluation.types'

export type { EtapeEvaluation, PreuveApi, ElementGrapheApi, EchangeGrapheApi, ContradictionApi, GrapheApi, VerdictApi, RegleEvalueeApi, VerdictProposeApi, CompteursEvaluationApi, TraitLienApi, GestesEvaluationApi, LectureEvaluationApi, ResumeEvaluationApi, OngletEvaluationsApi } from '~/api/evaluation.types'


/** Contrats de l'écran d'une évaluation d'architecture (UX-E10-F11) tels que le front les lit ; le contrat complet est côté API. */
export const TYPES_ELEMENT = ['acteur', 'systeme_externe', 'conteneur'] as const
export type TypeElement = (typeof TYPES_ELEMENT)[number]
export const MODES_ECHANGE = ['utilisation', 'api_synchrone', 'api_asynchrone', 'commande', 'evenement', 'batch'] as const
export type ModeEchange = (typeof MODES_ECHANGE)[number]
export const CONFIANCES_GRAPHE = ['haute', 'moyenne', 'basse'] as const
export type Confiance = (typeof CONFIANCES_GRAPHE)[number]
export const VERDICTS = ['conforme', 'ecart', 'a_confirmer', 'non_applicable'] as const
export type VerdictRegle = (typeof VERDICTS)[number]
export const GRAVITES = ['mineure', 'moyenne', 'majeure'] as const


/** Les deux pages de l'évaluation (`?etape=`) : 1 · Sources et graphe, 2 · Évaluation ; une évaluation au graphe validé s'ouvre sur la seconde. */
export const PAGES_EVALUATION = ['graphe', 'regles'] as const
export type PageEvaluation = (typeof PAGES_EVALUATION)[number]
export const pageDeUrl = (q: unknown, etape: EtapeEvaluation): PageEvaluation =>
  q === 'graphe' || q === 'regles' ? q : etape === 'graphe' ? 'graphe' : 'regles'

export const lienEvaluation = (id: string, page?: PageEvaluation): string => `/evaluations/${encodeURIComponent(id)}${page === undefined ? '' : `?etape=${page}`}`

/** Filtre de la liste des règles (maquette 04) : tous, NC proposées, indéterminées, conformes. */
export const FILTRES_REGLES = ['tous', 'ecart', 'a_confirmer', 'conforme'] as const
export type FiltreRegles = (typeof FILTRES_REGLES)[number]

/** Graphe envoyé à `modifierGraphe` : le graphe lu, avec une partie remplacée (le serveur revalide tout). */
export const grapheAvec = (g: GrapheApi, partie: Partial<GrapheApi>): GrapheApi => ({ elements: g.elements, echanges: g.echanges, contradictions: g.contradictions, ...partie })

/** Prochaine clé libre d'un élément ou d'un échange (`e12`, `c3`) : motif `[a-z][a-z0-9_]*` du serveur. */
export const cleLibre = (prefixe: string, prises: readonly string[]): string => {
  let n = prises.length + 1
  while (prises.includes(`${prefixe}${String(n)}`)) n++
  return `${prefixe}${String(n)}`
}
