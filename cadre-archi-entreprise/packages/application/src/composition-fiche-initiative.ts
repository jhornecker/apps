import { definirCalendrier } from './commandes/calendrier-initiative.ts'
import { apercuCalendrier } from './requetes/calendrier-initiative.ts'
import type { DepsApplication } from './deps-application.ts'

/** Calendrier de l'initiative (UX-E20-F06) : la commande et son aperçu. Composés ici et non dans `composition.ts` (fichier réservé à la refonte d'API, qui les y rangera). */
export const composerFicheInitiative = (deps: DepsApplication) => ({
  definirCalendrier: definirCalendrier(deps),
  apercuCalendrier: apercuCalendrier(deps),
})
