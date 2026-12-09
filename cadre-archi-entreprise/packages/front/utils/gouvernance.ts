import type { MeteoCode, SyntheseGouvernanceApi } from '~/utils/validation'

/** Météo de la gouvernance : calculée par le serveur (réponse de validation) ; ici, seule la couleur d'affichage. */
export type SyntheseGouvernance = SyntheseGouvernanceApi

export const couleurMeteo = (m: MeteoCode): 'conforme' | 'attente' | 'ecart' | 'brouillon' =>
  m === 'soleil' ? 'conforme' : m === 'nuage' ? 'attente' : m === 'orage' ? 'ecart' : 'brouillon'
