import { porteBrut, porteFetch } from '#porte'
import { resoudreCommande, resoudreLecture } from '~/api/commande-chemin'
import type { MethodeEcriture, PorteBrut, PorteFetch, TransportApi } from '~/api/transport'
import { lireErreurApi } from '~/utils/actions'
import { noterIndisponibilite } from '~/utils/indisponible'

type Fetcher = PorteFetch

/** Client de l'API via le BFF : ajoute le jeton CSRF aux écritures. Le navigateur ne manipule aucun jeton OIDC. */
type Brut = PorteBrut

export const creerClientApi = (fetcherBrut: Fetcher, brut: Brut = (url, init) => fetch(url, init)): TransportApi => {
  // Une route que le faux serveur de la maquette ne simule pas est retenue pour l'écran (voir `utils/indisponible.ts`) ; l'erreur est relancée telle quelle.
  const fetcher: Fetcher = async <T>(url: string, options?: Parameters<Fetcher>[1]): Promise<T> => {
    try {
      return await fetcherBrut<T>(url, options)
    } catch (e) {
      noterIndisponibilite(lireErreurApi(e).code)
      throw e
    }
  }
  let csrf: string | undefined
  const jetonCsrf = async (): Promise<string> => {
    if (csrf === undefined) {
      const s = await fetcher<{ connecte: boolean; csrf?: string }>('/auth/session')
      if (!s.connecte || s.csrf === undefined) throw new Error('non_authentifie')
      csrf = s.csrf
    }
    return csrf
  }
  return {
    lire: <T>(chemin: string): Promise<T> => fetcher<T>(`/api/${resoudreLecture(chemin)}`),
    ecrire: async <T>(chemin: string, methode: MethodeEcriture, body?: unknown): Promise<T> => {
      const e = resoudreCommande(chemin, methode, body)
      return fetcher<T>(`/api/${resoudreLecture(e.chemin)}`, { method: e.methode, body: e.corps, headers: { 'x-csrf-token': await jetonCsrf() } })
    },
    /** Écriture dont la réponse est lue en flux (SSE) : le jeton CSRF est ajouté, la `Response` est rendue telle quelle. */
    flux: async (chemin: string, body: unknown, signal?: AbortSignal): Promise<Response> =>
      brut(`/api/${resoudreLecture(chemin)}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream', 'x-csrf-token': await jetonCsrf() }, body: JSON.stringify(body), ...(signal === undefined ? {} : { signal }) }),
    /** À appeler après une déconnexion ou un 401 : le jeton CSRF appartenait à l'ancienne session. */
    oublier: (): void => {
      csrf = undefined
    },
  }
}

/** Porte vers le serveur : le BFF, ou le faux serveur du navigateur en mode maquette (choisi à la construction, voir `#porte`). */
export const useApi = (): TransportApi => creerClientApi(porteFetch, porteBrut)
