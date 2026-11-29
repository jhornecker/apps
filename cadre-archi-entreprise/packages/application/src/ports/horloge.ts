import type { DateIso } from '@cadre/domaine'

/** Date du jour pour les échéances et l'historique ; fixe en test. */
export interface Horloge {
  /** Instant ISO complet (`2026-11-29T10:15:00.000Z`). */
  maintenant(): string
  aujourdhui(): DateIso
}
