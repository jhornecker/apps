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

export const LIMITE_CORPS = 1_048_576
/** Seule commande qui porte un fichier : base64 dans du JSON. */
export const CHEMIN_DEPOT_DOCUMENT = 'commandes/joindreDocument'

/** Taille maximale du corps relayé : 1 Mo, sauf le dépôt d'un document (taille du fichier en base64 + enveloppe JSON, comme l'API). */
export const limiteCorps = (chemin: string, tailleMaxDocument: number): number =>
  chemin.split('/').filter((s) => s !== '').join('/') === CHEMIN_DEPOT_DOCUMENT ? Math.ceil(tailleMaxDocument * 1.4) + 4096 : LIMITE_CORPS

/** `Content-Disposition` de l'API, relayé seulement s'il force le téléchargement : le navigateur n'affiche jamais une pièce jointe. */
export const enteteTelechargement = (valeur: string | null): string | undefined =>
  valeur !== null && /^attachment(;|$)/i.test(valeur) ? valeur : undefined
