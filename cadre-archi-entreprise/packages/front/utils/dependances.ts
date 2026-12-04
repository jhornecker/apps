import type { CouleurStatut } from '~/utils/statuts'

/** Forme de `GET /objets/:id/dependances` et `GET /dependances/non-tenues` telle que le front la lit (le contrat complet est côté API). */
export type DependanceApi = {
  id: string; source: string; sourceInitiative: string; sourceGenre: 'lot' | 'implicite' | 'initiative'; sourceTitre: string | null
  cible: string; cibleType: 'noeud' | 'decision' | 'inconnue'; cibleResolue: string | null; cibleInitiative: string | null; cibleTitre: string | null
  nature: string; criticite: string; justification: string | null; livrableAttendu: string | null; aConfirmer: boolean
  etat: string; alerte: { code: string; niveau: 'rouge' | 'orange' } | null; classeePar: string | null; cycle: readonly string[] | null
  entrePortefeuilles: boolean; ecartTrimestres: number | null; ecartJours: number | null; dateTenable: string | null
  periodeSource: { debut: string; fin: string } | null; periodeCible: { debut: string; fin: string } | null
  sourcePortefeuille: string | null; sourceOrigine: string | null
}
export type NoeudDependancesApi = { noeud: string; genre: 'lot' | 'implicite' | 'initiative'; titre: string; statut: string; dependDe: readonly DependanceApi[]; requisPar: readonly DependanceApi[] }
export type DependancesInitiativeApi = {
  initiative: string; modifiable: boolean; noeuds: readonly NoeudDependancesApi[]
  /** Périodes estimées par le serveur des projets liés qu'aucun scénario ne place (par ID de lot ou d'initiative). */
  periodesEstimees: Readonly<Record<string, { debut: string; fin: string }>>
}
export type DependancesNonTenuesApi = { dependances: readonly DependanceApi[]; rouges: number; oranges: number; classees: number }

const COULEURS_NIVEAU: Readonly<Record<string, CouleurStatut>> = { rouge: 'ecart', orange: 'attente' }
export const couleurNiveauDependance = (niveau: string): CouleurStatut => COULEURS_NIVEAU[niveau] ?? 'brouillon'

/** Un lot (`INI-009-L1`) n'a pas de fiche : le lien mène à l'initiative qui le porte. */
export const idFicheDe = (id: string): string => id.replace(/-L\d+$/, '')

/** Une dépendance a-t-elle une alerte à proposer à l'arbitrage ? Non classée, vers une initiative (pas une décision), jamais pour un cycle. */
export const arbitrable = (d: DependanceApi): boolean => d.alerte !== null && d.classeePar === null && d.cibleInitiative !== null && d.cible !== d.source && d.etat !== 'cycle'

/** Les deux initiatives de l'arbitrage : la dépendante, puis la prérequise. `null` quand c'est la même initiative. */
export const initiativesArbitrage = (d: DependanceApi): readonly [string, string] | null =>
  d.cibleInitiative === null || d.cibleInitiative === d.sourceInitiative ? null : [d.sourceInitiative, d.cibleInitiative]
