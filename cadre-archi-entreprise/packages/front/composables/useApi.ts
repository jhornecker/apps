import { porteBrut, porteFetch } from '#porte'
import { lireErreurApi } from '~/utils/actions'
import { noterIndisponibilite } from '~/utils/indisponible'

type Fetcher = <T>(url: string, options?: { method?: string; body?: unknown; headers?: Record<string, string> }) => Promise<T>

/** Client de l'API via le BFF : ajoute le jeton CSRF aux écritures. Le navigateur ne manipule aucun jeton OIDC. */
type Brut = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<Response>

export const creerClientApi = (fetcherBrut: Fetcher, brut: Brut = (url, init) => fetch(url, init)) => {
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
    lire: <T>(chemin: string): Promise<T> => fetcher<T>(`/api/${chemin}`),
    ecrire: async <T>(chemin: string, methode: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> =>
      fetcher<T>(`/api/${chemin}`, { method: methode, body, headers: { 'x-csrf-token': await jetonCsrf() } }),
    /** Écriture dont la réponse est lue en flux (SSE) : le jeton CSRF est ajouté, la `Response` est rendue telle quelle. */
    flux: async (chemin: string, body: unknown, signal?: AbortSignal): Promise<Response> =>
      brut(`/api/${chemin}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream', 'x-csrf-token': await jetonCsrf() }, body: JSON.stringify(body), ...(signal === undefined ? {} : { signal }) }),
    /** À appeler après une déconnexion ou un 401 : le jeton CSRF appartenait à l'ancienne session. */
    oublier: (): void => {
      csrf = undefined
    },
  }
}

/** Porte vers le serveur : le BFF, ou le faux serveur du navigateur en mode maquette (choisi à la construction, voir `#porte`). */
export const useApi = () => creerClientApi(porteFetch, porteBrut)
