/**
 * Mode d'affichage de la campagne budgétaire (UX-E04-F03, V3-1) : « lecture » ou « édition », commun à toutes les vues de la
 * campagne et mémorisé dans un cookie. Ce n'est qu'un **masque d'affichage** : aucune commande ne lit le mode, le serveur reste
 * l'autorité sur les droits.
 */
export const MODES_EDITION = ['lecture', 'edition'] as const
export type ModeEdition = (typeof MODES_EDITION)[number]
export const MODE_PAR_DEFAUT: ModeEdition = 'lecture'
export const COOKIE_MODE_CAMPAGNE = 'cadre_mode_campagne'

/** Valeur lue d'un cookie : hors de la liste fermée, on retombe sur la lecture. */
export const modeValide = (valeur: unknown): ModeEdition =>
  typeof valeur === 'string' && (MODES_EDITION as readonly string[]).includes(valeur) ? (valeur as ModeEdition) : MODE_PAR_DEFAUT
