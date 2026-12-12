import type { NomsApi } from '~/utils/personnes'
import type { DispositionApi } from '~/utils/schemas'
import type { ArchitectureApi, Geste, PropositionNotationApi, SourcePropositionApi } from '~/utils/notation'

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
export type EtapeEvaluation = 'graphe' | 'verdicts' | 'validee'

export type PreuveApi = { source: string; repere: string | null; extrait: string | null }
export type ElementGrapheApi = { cle: string; type: TypeElement; nom: string; application: string | null; description: string | null; preuve: PreuveApi | null; confiance: Confiance | null }
export type EchangeGrapheApi = { cle: string; de: string; vers: string; mode: ModeEchange; libelle: string; preuve: PreuveApi | null; confiance: Confiance | null }
export type ContradictionApi = {
  cle: string
  sujet: string
  porteSur: string | null
  versions: PreuveApi[]
  issue: 'retenue' | 'ignoree' | 'question' | null
  retenue: number | null
  question: string | null
}
export type GrapheApi = { elements: ElementGrapheApi[]; echanges: EchangeGrapheApi[]; contradictions: ContradictionApi[] }
export type VerdictApi = {
  regle: string
  statut: VerdictRegle
  gravite: string | null
  question: string | null
  raison: string | null
  explication: string | null
  preuve: PreuveApi | null
  appui: string | null
  nc: string | null
  par: string
  le: string
}
export type RegleEvalueeApi = {
  id: string
  titre: string
  niveau: string
  verification: string
  critere: string
  verdict: VerdictApi | null
  effectif: VerdictRegle | null
  ncACreer: boolean
  /** Verdict proposé par l'assistant, en attente (UX-E10-F13). */
  proposition: VerdictProposeApi | null
  /** Statut montré, compté et filtré (effectif, sinon proposé), rendu par le serveur. */
  affiche: VerdictRegle | null
  /** Source de la preuve montrée, décrite par le code. */
  preuveSource: SourcePropositionApi | null
}
export type VerdictProposeApi = {
  regle: string
  statut: 'conforme' | 'ecart' | 'a_confirmer'
  gravite: string | null
  question: string | null
  explication: string | null
  preuve: { source: string; repere: string | null; extrait: string | null } | null
  appui: string | null
  etat: 'propose' | 'retenue' | 'ecartee'
}
export type CompteursEvaluationApi = { applicables: number; conformes: number; ecarts: number; aConfirmer: number; nonApplicables: number; nonEvaluees: number }
export type TraitLienApi = { mode: ModeEchange | null; enQuestion: boolean }
export type GestesEvaluationApi = {
  modifierGraphe: Geste
  validerGraphe: Geste
  verdicts: Geste
  /** `null` sans l'extension Architecture : rien des NC n'est affiché. */
  creerNc: Geste | null
  redigerAdr: Geste
  validerEvaluation: Geste
  exporterPptx: Geste
  noterArchitecture: Geste
  assistant: Geste
  propositions: Geste
  creerNcPropose: Geste | null
  propositionArchitecture: Geste
  extraire: Geste
}
export type LectureEvaluationApi = {
  /** Noms de ceux qui ont validé le graphe et l'évaluation ; un identifiant inconnu en est absent. */
  noms?: NomsApi
  evaluation: {
    id: string
    titre: string
    statut: 'brouillon' | 'validee'
    graphe: GrapheApi
    grapheValideLe: string | null
    grapheValidePar: string | null
    verdicts: VerdictApi[]
    valideeLe: string | null
    valideePar: string | null
    creeLe: string
    creePar: string
  } & Record<string, unknown>
  application: { id: string; titre: string } | null
  architecture: ArchitectureApi | null
  applicationsDuGraphe: { id: string; titre: string }[]
  sources: { citees: string[]; nombre: number }
  etape: EtapeEvaluation
  schemas: { c1: DispositionApi | null; c2: DispositionApi | null }
  traits: { c1: TraitLienApi[] | null; c2: TraitLienApi[] | null }
  familles: { famille: string; regles: RegleEvalueeApi[] }[]
  compteurs: CompteursEvaluationApi
  compteursAffiches: CompteursEvaluationApi & { proposes: number }
  comptesParFamille: { famille: string; conformes: number; ecarts: number; aConfirmer: number; nonApplicables: number }[]
  contradictionsOuvertes: string[]
  echangesEnQuestion: string[]
  decision: { id: string; titre: string; statut: string } | null
  gestes: GestesEvaluationApi
  creations: { nc: number | null; questions: number; points: number; prochaineSeance: { id: string; titre: string; date: string } | null }
  /** Dernière demande de verdicts à l'assistant (UX-E10-F13). */
  propositions: { demandeeLe: string; enAttente: number } | null
  /** Note d'architecture proposée par l'assistant (UX-E10-F12), en attente. */
  propositionArchitecture: PropositionNotationApi | null
}
export type ResumeEvaluationApi = {
  id: string
  titre: string
  statut: 'brouillon' | 'validee'
  etape: EtapeEvaluation
  creeLe: string
  grapheValideLe: string | null
  valideeLe: string | null
  compteurs: CompteursEvaluationApi
  creePar: string
  note: number | null
}
export type OngletEvaluationsApi = { evaluations: ResumeEvaluationApi[]; gestes: { lancer: Geste } }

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
