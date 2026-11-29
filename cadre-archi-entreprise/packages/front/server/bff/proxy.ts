/** En-têtes relayés vers l'API : liste blanche. Cookie, Authorization, Origin et CSRF entrants ne passent jamais. */
const RELAYES = ['accept', 'accept-language', 'content-type', 'x-request-id'] as const

export const construireEntetesAmont = (entrants: (nom: string) => string | undefined, jeton: string): Headers => {
  const h = new Headers()
  for (const nom of RELAYES) {
    const v = entrants(nom)
    if (v !== undefined) h.set(nom, v)
  }
  h.set('authorization', `Bearer ${jeton}`)
  return h
}

/** Chemin amont dérivé du chemin demandé : pas de `..`, pas d'hôte, rien d'autre que le chemin et la requête. */
export const urlAmont = (apiUrl: string, chemin: string, recherche: string): URL | undefined => {
  const segments = chemin.split('/').filter((s) => s !== '')
  if (segments.some((s) => s === '.' || s === '..' || s.includes('\\') || /%2e|%2f|%5c/i.test(s))) return undefined
  const base = apiUrl.replace(/\/+$/, '')
  return new URL(`${base}/${segments.join('/')}${recherche}`)
}
