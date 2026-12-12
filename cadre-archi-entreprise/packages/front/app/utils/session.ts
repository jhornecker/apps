/**
 * Destination après la déconnexion, telle que le BFF l'indique (`{ redirection }`) : fin de session chez l'IdP (https)
 * ou chemin du site. Tout le reste (valeur absente, `//hote`, autre schéma) retombe sur l'accueil.
 */
export const cibleDeconnexion = (reponse: unknown): string => {
  const brut = typeof reponse === 'object' && reponse !== null ? (reponse as { redirection?: unknown }).redirection : undefined
  if (typeof brut !== 'string' || brut === '') return '/'
  // Tabulations et retours à la ligne sont retirés par le navigateur : `/\t/hote` deviendrait `//hote`. On les refuse tous.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(brut) || brut !== brut.trim()) return '/'
  if (brut.startsWith('/') && !brut.startsWith('//')) return brut
  try {
    const u = new URL(brut)
    return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) ? u.toString() : '/'
  } catch {
    return '/'
  }
}

type Fetcher = <T>(url: string, options?: { method?: string; headers?: Record<string, string> }) => Promise<T>

const statutDe = (e: unknown): number | undefined => {
  const x = e as { statusCode?: number; status?: number } | null
  return x?.statusCode ?? x?.status
}

/**
 * Termine la session du BFF avec son jeton CSRF et rend la destination à suivre. Une session déjà expirée (401) n'est
 * pas une erreur : on repart de l'accueil. Toute autre panne (réseau, 403 CSRF ou origine) est relancée : la session
 * existe peut-être encore, l'afficher comme déconnecté serait trompeur.
 */
export const terminerSession = async (fetcher: Fetcher): Promise<{ cible: string }> => {
  const { csrf } = await fetcher<{ csrf?: string }>('/auth/session')
  try {
    const reponse = await fetcher<unknown>('/auth/deconnexion', { method: 'POST', headers: csrf === undefined ? {} : { 'x-csrf-token': csrf } })
    return { cible: cibleDeconnexion(reponse) }
  } catch (e) {
    if (statutDe(e) === 401) return { cible: '/' }
    throw e
  }
}

/** Fenêtre pendant laquelle une seconde redirection automatique vers la connexion est un signe de boucle. */
export const FENETRE_BOUCLE_MS = 20_000

/** Vrai si l'on peut rediriger vers la connexion : la dernière tentative remonte à plus d'une fenêtre (ou n'existe pas). */
export const peutRedirigerVersConnexion = (derniereTentativeMs: number | null, maintenantMs: number): boolean =>
  derniereTentativeMs === null || !Number.isFinite(derniereTentativeMs) || maintenantMs - derniereTentativeMs >= FENETRE_BOUCLE_MS || maintenantMs < derniereTentativeMs
