/**
 * Destination après la déconnexion, telle que le BFF l'indique (`{ redirection }`) : fin de session chez l'IdP (https)
 * ou chemin du site. Tout le reste (valeur absente, `//hote`, autre schéma) retombe sur l'accueil.
 */
export const cibleDeconnexion = (reponse: unknown): string => {
  const brut = typeof reponse === 'object' && reponse !== null ? (reponse as { redirection?: unknown }).redirection : undefined
  if (typeof brut !== 'string' || brut === '') return '/'
  if (brut.startsWith('/') && !brut.startsWith('//') && !brut.startsWith('/\\')) return brut
  try {
    const u = new URL(brut)
    return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) ? u.toString() : '/'
  } catch {
    return '/'
  }
}
