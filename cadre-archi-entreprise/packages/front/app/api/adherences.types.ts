// Types de réponse du domaine « adhérences » (matrice, ordre de construction, dépendances) : déplacés de `utils/` (LLD clients d'API § 2.2). Aucune règle ici.

/** Forme de `GET /objets/:id/dependances` et `GET /dependances/non-tenues` telle que le front la lit (le contrat complet est côté API). */
export type DependanceApi = {
  id: string; source: string; sourceInitiative: string; sourceGenre: 'lot' | 'implicite' | 'initiative'; sourceTitre: string | null
  cible: string; cibleType: 'noeud' | 'decision' | 'inconnue'; cibleResolue: string | null; cibleInitiative: string | null; cibleTitre: string | null
  nature: string; criticite: string; justification: string | null; livrableAttendu: string | null; aConfirmer: boolean
  etat: string; alerte: { code: string; niveau: 'rouge' | 'orange' } | null; cycle: readonly string[] | null
  entrePortefeuilles: boolean; ecartTrimestres: number | null; ecartJours: number | null; dateTenable: string | null
  periodeSource: { debut: string; fin: string } | null; periodeCible: { debut: string; fin: string } | null
  sourcePortefeuille: string | null; sourceOrigine: string | null
}
export type NoeudDependancesApi = { noeud: string; genre: 'lot' | 'implicite' | 'initiative'; titre: string; statut: string; dependDe: readonly DependanceApi[]; requisPar: readonly DependanceApi[] }
export type DependancesInitiativeApi = {
  initiative: string; modifiable: boolean; noeuds: readonly NoeudDependancesApi[]
  /** Périodes estimées par le serveur des projets liés dont aucun lot n'est daté (par ID de lot ou d'initiative). */
  periodesEstimees: Readonly<Record<string, { debut: string; fin: string }>>
}
export type DependancesNonTenuesApi = { dependances: readonly DependanceApi[]; rouges: number; oranges: number }
/** Forme de `GET /adherences/matrice` telle que le front la lit (le contrat complet est côté API). Aucun calcul métier ici : seulement de la présentation. */
export type SignalAdherenceApi = { code: string; poids: number; elements: readonly string[] }
export type AdherenceApi = {
  a: string; b: string; lotA: string | null; lotB: string | null; signaux: readonly SignalAdherenceApi[]; score: number
  /** Score au-dessus du seuil « élevé » (règle du serveur) : puce foncée. */
  eleve: boolean
  etat: 'proposee' | 'a_requalifier' | 'qualifiee'; qualification: 'dependance' | 'conflit' | 'doublon' | 'voisinage' | null; nouveauxSignaux: readonly string[]
  parLots: readonly { a: string; b: string; score: number; eleve: boolean; signaux: readonly SignalAdherenceApi[] }[]
  aTitre: string; bTitre: string; aPortefeuille: string | null; bPortefeuille: string | null; entrePortefeuilles: boolean
  qualifiee: { qualifiePar: string; date: string; decision: string | null; score: number; signaux: readonly string[] } | null
  conflitOuvert: boolean; statutDecision: string | null
}
export type InitiativeMatriceApi = {
  id: string; titre: string; statut: string; portefeuille: string | null; origine: string | null; priorite: 'p1' | 'p2' | 'p3'; periode: { debut: string; fin: string } | null; scoreCumule: number
  lots: readonly { id: string; titre: string; statut: string }[]
}
export type DependanceMatriceApi = {
  source: string; sourceInitiative: string; cible: string; cibleResolue: string | null; cibleInitiative: string
  criticite: 'bloquante' | 'souhaitable'; nature: string; etat: string; nonTenue: boolean
  /** Dépendance obligatoire dont le prérequis est moins prioritaire que le projet (règle du serveur). */
  conflitPriorite: boolean
  justification: string | null; livrableAttendu: string | null; aConfirmer: boolean
}
export type ConflitPriorite = { source: string; cible: string; prioriteSource: 'p1' | 'p2' | 'p3'; prioriteCible: 'p1' | 'p2' | 'p3' }
export type MatriceAdherencesApi = {
  seuil: number; assistantActif: boolean; total: number; filtreObligatoire: boolean; limite: number; portefeuilles: readonly string[]; origines: readonly string[]
  initiatives: readonly InitiativeMatriceApi[]; adherences: readonly AdherenceApi[]; dependances: readonly DependanceMatriceApi[]
  conflitsPriorite: readonly ConflitPriorite[]
  arbitragesOuverts: readonly { decision: string; initiatives: readonly string[] }[]
  bandeau: { nonQualifiees: number; dependancesNonTenues: number; conflitsOuverts: number; plusAdherentes: readonly { id: string; titre: string; score: number }[] }
}
/** Forme de `GET /adherences/ordre` (contrat `OrdreConstruction` de l'API) : niveaux et groupes déjà ordonnés par le serveur, le front ne fait que les dessiner. */
export type InitiativeOrdonneeApi = { id: string; titre: string; priorite: 'p1' | 'p2' | 'p3'; demarrage: string | null; attend: readonly string[] }
export type ElementNiveauApi =
  | { type: 'initiative'; initiative: InitiativeOrdonneeApi }
  | { type: 'ensemble'; motif: 'adherence'; initiatives: readonly InitiativeOrdonneeApi[] }
export type OrdreConstructionApi = {
  niveaux: readonly { rang: number; elements: readonly ElementNiveauApi[] }[]
  bloques: readonly { motif: 'cycle_dependances'; initiatives: readonly InitiativeOrdonneeApi[] }[]
  /** Dates en conflit, calculées par le serveur : le prérequis `amont` démarre `ecart` trimestres après `aval`, qui l'attend. */
  conflits: readonly { amont: string; aval: string; ecart: number }[]
  liensTenus: number
  pointBloquant: { initiative: string; touchees: number } | null
  /** Initiatives actives sans aucun lien : hors de l'arbre, montrées seulement à la demande. */
  sansLien: readonly InitiativeOrdonneeApi[]
}

/** Dépendance proposée par l'assistant pour une paire d'initiatives (`proposerQualificationAdherence`). */
export type DependanceProposeeApi = { sens: string; source: string; cible: string; nature: string; criticite: string }
export type PropositionAdherenceApi = { qualification: string; justification: string; dependance: DependanceProposeeApi | null }
/** `proposition` nulle : l'assistant n'a rien proposé, `raison` dit pourquoi. */
export type ReponsePropositionAdherenceApi = { proposition: PropositionAdherenceApi | null; raison: string | null }
