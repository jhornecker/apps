import type { Horloge } from '@cadre/application'

/** Horloge du système (UTC). */
export const horlogeSysteme: Horloge = {
  maintenant: () => new Date().toISOString(),
  aujourdhui: () => new Date().toISOString().slice(0, 10),
}
