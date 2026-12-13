import { vi } from 'vitest'
import type { MethodeEcriture, TransportApi } from '~/api/transport'

/** Un appel enregistré par le faux transport. `lire` et `flux` n'ont pas de corps de méthode : `GET` pour une lecture, `POST` pour un flux. */
export type AppelTransport = { methode: 'GET' | MethodeEcriture; chemin: string; corps?: unknown }
/** Réponse d'un chemin : une valeur, ou une fonction de l'appel (pour répondre selon le corps, ou lever une erreur). */
export type ReponseTransport = unknown

export type TransportMemoire = TransportApi & { appels: AppelTransport[] }

/**
 * Faux transport typé `TransportApi` pour les tests des clients et des composants (LLD clients d'API § 2.3) : il enregistre
 * `{ methode, chemin, corps }` et répond selon la table `chemin → réponse`. Un chemin absent de la table répond `undefined`.
 * À poser dans un test par `vi.stubGlobal('useApi', () => transportMemoire({ … }))`.
 */
export const transportMemoire = (reponses: Record<string, ReponseTransport> = {}): TransportMemoire => {
  const appels: AppelTransport[] = []
  const repondre = async (appel: AppelTransport): Promise<unknown> => {
    appels.push(appel)
    const r = reponses[appel.chemin]
    return typeof r === 'function' ? (r as (a: AppelTransport) => unknown)(appel) : r
  }
  return {
    appels,
    lire: vi.fn(async <T>(chemin: string) => (await repondre({ methode: 'GET', chemin })) as T) as TransportApi['lire'],
    ecrire: vi.fn(async <T>(chemin: string, methode: MethodeEcriture, corps?: unknown) =>
      (await repondre({ methode, chemin, ...(corps === undefined ? {} : { corps }) })) as T) as TransportApi['ecrire'],
    flux: vi.fn(async (chemin: string, corps: unknown) => (await repondre({ methode: 'POST', chemin, corps })) as Response) as TransportApi['flux'],
    oublier: vi.fn(),
  }
}
