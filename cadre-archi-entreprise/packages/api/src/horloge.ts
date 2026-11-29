import type { Horloge } from '@cadre/application'
import type { DateIso } from '@cadre/domaine'

/** Horloge du système (UTC). */
export const horlogeSysteme: Horloge = {
  maintenant: () => new Date().toISOString(),
  aujourdhui: () => new Date().toISOString().slice(0, 10) as DateIso,
}
