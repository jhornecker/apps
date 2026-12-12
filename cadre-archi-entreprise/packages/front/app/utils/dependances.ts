import type { DependanceApi } from '~/api/adherences.types'
export type { DependanceApi, NoeudDependancesApi, DependancesInitiativeApi, DependancesNonTenuesApi } from '~/api/adherences.types'

/** Un lot (`INI-009-L1`) n'a pas de fiche : le lien mène à l'initiative qui le porte. */
export const idFicheDe = (id: string): string => id.replace(/-L\d+$/, '')

/** Une dépendance a-t-elle une alerte à proposer à l'arbitrage ? Vers une initiative (pas une décision), jamais pour un cycle. */
export const arbitrable = (d: DependanceApi): boolean => d.alerte !== null && d.cibleInitiative !== null && d.cible !== d.source && d.etat !== 'cycle'

/** Les deux initiatives de l'arbitrage : la dépendante, puis la prérequise. `null` quand c'est la même initiative. */
export const initiativesArbitrage = (d: DependanceApi): readonly [string, string] | null =>
  d.cibleInitiative === null || d.cibleInitiative === d.sourceInitiative ? null : [d.sourceInitiative, d.cibleInitiative]
