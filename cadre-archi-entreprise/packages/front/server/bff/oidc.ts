import * as client from 'openid-client'
import type { ConfigurationBff } from './config'

export type EtatConnexion = { readonly state: string; readonly nonce: string; readonly verifier: string }

export type Jetons = {
  readonly accessToken: string
  readonly refreshToken?: string
  readonly idToken?: string
  /** Échéance du jeton d'accès, en secondes epoch. */
  readonly expireS: number
  readonly sub: string
  readonly nom: string
}

/** Ce que le BFF attend d'un client OIDC ; `openid-client` en est l'adaptateur, un faux en test. */
export interface ClientOidc {
  demarrer(): Promise<{ readonly url: string; readonly etat: EtatConnexion }>
  echanger(urlRetour: URL, etat: EtatConnexion): Promise<Jetons>
  renouveler(refreshToken: string): Promise<Jetons>
  /** URL de fin de session de l'IdP, si l'IdP en expose une. */
  urlDeconnexion(idToken: string | undefined): Promise<string | undefined>
}

const versJetons = (r: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers, maintenantS: number, ancien?: Jetons): Jetons => {
  const claims = r.claims()
  const sub = claims?.sub ?? ancien?.sub
  if (sub === undefined) throw new Error('jeton d\'identité sans sujet')
  const nomBrut = claims?.['name'] ?? claims?.['preferred_username']
  return {
    accessToken: r.access_token,
    ...((r.refresh_token ?? ancien?.refreshToken) !== undefined ? { refreshToken: r.refresh_token ?? ancien?.refreshToken } : {}),
    ...((r.id_token ?? ancien?.idToken) !== undefined ? { idToken: r.id_token ?? ancien?.idToken } : {}),
    expireS: maintenantS + (r.expires_in ?? 300),
    sub,
    nom: typeof nomBrut === 'string' ? nomBrut : (ancien?.nom ?? sub),
  } as Jetons
}

/** Client `openid-client` v6 : Authorization Code + PKCE S256, `state` et `nonce`. Découverte paresseuse, mémorisée. */
export const creerClientOidc = (config: ConfigurationBff, maintenantS: () => number): ClientOidc => {
  let decouverte: Promise<client.Configuration> | undefined
  const configuration = (): Promise<client.Configuration> => {
    decouverte ??= client.discovery(new URL(config.emetteur), config.clientId, config.clientSecret).catch((e: unknown) => {
      decouverte = undefined
      throw e
    })
    return decouverte
  }
  const redirectUri = `${config.urlPublique}/auth/retour`
  return {
    async demarrer() {
      const c = await configuration()
      const verifier = client.randomPKCECodeVerifier()
      const etat: EtatConnexion = { state: client.randomState(), nonce: client.randomNonce(), verifier }
      const url = client.buildAuthorizationUrl(c, {
        redirect_uri: redirectUri,
        scope: config.scopes,
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        state: etat.state,
        nonce: etat.nonce,
      })
      return { url: url.href, etat }
    },
    async echanger(urlRetour, etat) {
      const c = await configuration()
      const r = await client.authorizationCodeGrant(c, urlRetour, {
        pkceCodeVerifier: etat.verifier,
        expectedState: etat.state,
        expectedNonce: etat.nonce,
      })
      return versJetons(r, maintenantS())
    },
    async renouveler(refreshToken) {
      const c = await configuration()
      const r = await client.refreshTokenGrant(c, refreshToken)
      return versJetons(r, maintenantS(), { accessToken: '', refreshToken, expireS: 0, sub: '', nom: '' })
    },
    async urlDeconnexion(idToken) {
      try {
        const c = await configuration()
        return client.buildEndSessionUrl(c, {
          ...(idToken !== undefined ? { id_token_hint: idToken } : {}),
          post_logout_redirect_uri: config.urlPublique,
        }).href
      } catch {
        return undefined
      }
    },
  }
}
