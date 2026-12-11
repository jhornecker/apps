import * as client from 'openid-client'
import type { ConfigOidc } from './config.ts'

/**
 * Connexion des opérateurs : OIDC, flux code + PKCE (openid-client). Derrière une interface étroite, pour qu'aucun test
 * n'ait besoin d'un fournisseur d'identité.
 */

export type Revendications = Readonly<Record<string, unknown>>

export type FournisseurOidc = {
  /** URL où envoyer le navigateur. */
  readonly urlAutorisation: (p: { state: string; nonce: string; verificateur: string }) => Promise<URL>
  /** Échange le code reçu au retour ; retourne les revendications du jeton d'identité (déjà vérifié par openid-client). */
  readonly echanger: (p: { urlRetour: URL; state: string; nonce: string; verificateur: string }) => Promise<Revendications>
}

export const nouvellesVerifications = async (): Promise<{ state: string; nonce: string; verificateur: string; challenge: string }> => {
  const verificateur = client.randomPKCECodeVerifier()
  return { state: client.randomState(), nonce: client.randomNonce(), verificateur, challenge: await client.calculatePKCECodeChallenge(verificateur) }
}

export const fournisseurOidc = (cfg: ConfigOidc, urlRetour: string): FournisseurOidc => {
  let config: Promise<client.Configuration> | undefined
  const configuration = (): Promise<client.Configuration> => {
    config ??= client.discovery(new URL(cfg.issuer), cfg.clientId, cfg.clientSecret)
    return config
  }
  return {
    urlAutorisation: async ({ state, nonce, verificateur }) =>
      client.buildAuthorizationUrl(await configuration(), {
        redirect_uri: urlRetour,
        scope: cfg.scopes,
        state,
        nonce,
        code_challenge: await client.calculatePKCECodeChallenge(verificateur),
        code_challenge_method: 'S256',
      }),
    echanger: async ({ urlRetour: courante, state, nonce, verificateur }) => {
      const jetons = await client.authorizationCodeGrant(await configuration(), courante, { pkceCodeVerifier: verificateur, expectedState: state, expectedNonce: nonce, idTokenExpected: true })
      const claims = jetons.claims()
      if (claims === undefined) throw new Error('jeton d\'identité absent')
      return claims
    },
  }
}

/** Valeurs d'une revendication de groupes ou de rôles : liste ou texte (séparé par des espaces ou des virgules). */
const valeursDe = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
  if (typeof v === 'string') return v.split(/[\s,]+/).filter((x) => x !== '')
  return []
}

/** Vrai si la revendication configurée contient la valeur d'opérateur (comparaison exacte, sensible à la casse). */
export const estOperateur = (claims: Revendications, cfg: Pick<ConfigOidc, 'claim' | 'role'>): boolean => valeursDe(claims[cfg.claim]).includes(cfg.role)

export const nomAffichable = (claims: Revendications): string => {
  for (const cle of ['name', 'preferred_username', 'email']) {
    const v = claims[cle]
    if (typeof v === 'string' && v.trim() !== '') return v.trim().slice(0, 100)
  }
  return 'Opérateur'
}
