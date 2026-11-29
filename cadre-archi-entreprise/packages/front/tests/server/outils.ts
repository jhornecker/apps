import { creerBff, type RequeteBff } from '../../server/bff/bff'
import type { ConfigurationBff } from '../../server/bff/config'
import type { ClientOidc, Jetons } from '../../server/bff/oidc'
import { MagasinSessionsMemoire } from '../../server/bff/sessions'

export const CONFIG: ConfigurationBff = {
  urlPublique: 'https://cadre.exemple.test',
  emetteur: 'https://idp.exemple.test',
  clientId: 'cadre',
  clientSecret: 'secret-de-test-client',
  scopes: 'openid',
  cleSession: 'cle-de-session-de-test-0123456789abcdef',
  dureeSessionS: 3600,
  securise: true,
}

export const JETONS: Jetons = {
  accessToken: 'ACCESS-TOKEN-SECRET',
  refreshToken: 'REFRESH-TOKEN-SECRET',
  idToken: 'ID-TOKEN-SECRET',
  expireS: 1000 + 300,
  sub: 'u-1',
  nom: 'Alice Test',
}

/** Faux IdP : enregistre les appels et rend des jetons prévus. */
export const fauxOidc = (surcharges: Partial<ClientOidc> = {}): ClientOidc & { appels: string[] } => {
  const appels: string[] = []
  return {
    appels,
    async demarrer() {
      appels.push('demarrer')
      return { url: 'https://idp.exemple.test/auth?x=1', etat: { state: 's1', nonce: 'n1', verifier: 'verifier-secret-xyz' } }
    },
    async echanger(_url, etat) {
      appels.push(`echanger:${etat.state}`)
      return JETONS
    },
    async renouveler() {
      appels.push('renouveler')
      return { ...JETONS, accessToken: 'ACCESS-RENOUVELE', expireS: 5000 }
    },
    async urlDeconnexion() {
      return 'https://idp.exemple.test/logout'
    },
    ...surcharges,
  }
}

export const monter = (oidc = fauxOidc(), t = { s: 1000 }) => {
  const magasin = new MagasinSessionsMemoire()
  const bff = creerBff({ config: CONFIG, oidc, magasin, maintenantS: () => t.s })
  return { bff, magasin, oidc, t }
}

/** Requête avec cookies issus des `Set-Cookie` d'une réponse précédente. */
export const requete = (url: string, cookies: readonly string[] = [], methode = 'GET', entetes: Record<string, string> = {}): RequeteBff => {
  const jar = new Map<string, string>()
  for (const c of cookies) {
    const [paire = ''] = c.split(';')
    const i = paire.indexOf('=')
    const valeur = paire.slice(i + 1)
    if (valeur === '') jar.delete(paire.slice(0, i))
    else jar.set(paire.slice(0, i), valeur)
  }
  return { methode, url: new URL(url, 'https://cadre.exemple.test'), cookie: (n) => jar.get(n), entete: (n) => entetes[n.toLowerCase()] }
}
