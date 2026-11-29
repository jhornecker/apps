import type { Identite, Utilisateur } from '@cadre/application'
import { ROLES, type Role } from '@cadre/domaine'
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

export type ConfigurationJetons = {
  readonly emetteur: string
  readonly audience: string
  readonly claimGroupes: string
  /** Identifiants de groupes de l'IdP, par rôle. */
  readonly groupes: Readonly<Record<Role, readonly string[]>>
}

/** Rôles d'un utilisateur : union des rôles dont au moins un groupe correspond. Sans groupe reconnu : aucun rôle. */
export const rolesDepuisGroupes = (groupes: unknown, config: Pick<ConfigurationJetons, 'groupes'>): readonly Role[] => {
  const recus = new Set(Array.isArray(groupes) ? groupes.filter((g): g is string => typeof g === 'string') : typeof groupes === 'string' ? [groupes] : [])
  return ROLES.filter((role) => config.groupes[role].some((g) => recus.has(g)))
}

/** Algorithmes asymétriques seulement : jamais `none`, jamais HS* (clé partagée). */
const ALGORITHMES = ['RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'ES512', 'EdDSA']

/**
 * Vérifie un jeton d'accès (signature par les clés de l'émetteur, `iss`, `aud`, `exp`) et en tire l'utilisateur.
 * Retourne `undefined` pour tout jeton invalide, sans détail (rien à apprendre à un appelant hostile).
 * `cles` est injectable pour les tests ; par défaut, le JWKS de l'émetteur est découvert paresseusement.
 */
export const creerVerificateurJetons = (
  config: ConfigurationJetons,
  options: { readonly cles?: JWTVerifyGetKey; readonly fetchJson?: (url: string) => Promise<unknown> } = {},
): ((jeton: string) => Promise<Utilisateur | undefined>) => {
  let jwks: Promise<JWTVerifyGetKey> | undefined
  const cles = (): Promise<JWTVerifyGetKey> => {
    if (options.cles !== undefined) return Promise.resolve(options.cles)
    jwks ??= (async () => {
      const lire = options.fetchJson ?? (async (url: string) => (await fetch(url, { signal: AbortSignal.timeout(5000) })).json() as Promise<unknown>)
      const emetteur = config.emetteur.replace(/\/+$/, '')
      const doc = (await lire(`${emetteur}/.well-known/openid-configuration`)) as { jwks_uri?: unknown; issuer?: unknown }
      if (typeof doc.issuer !== 'string' || doc.issuer.replace(/\/+$/, '') !== emetteur) throw new Error('émetteur inattendu')
      if (typeof doc.jwks_uri !== 'string') throw new Error('jwks_uri absent')
      return createRemoteJWKSet(new URL(doc.jwks_uri))
    })().catch((e: unknown) => {
      jwks = undefined
      throw e
    })
    return jwks
  }
  return async (jeton) => {
    try {
      const { payload } = await jwtVerify(jeton, await cles(), {
        issuer: config.emetteur,
        audience: config.audience,
        algorithms: ALGORITHMES,
        clockTolerance: 5,
        requiredClaims: ['exp', 'sub'],
      })
      if (typeof payload.sub !== 'string' || payload.sub === '') return undefined
      return { id: payload.sub, roles: rolesDepuisGroupes(payload[config.claimGroupes], config) }
    } catch {
      return undefined
    }
  }
}

/** Identité d'une requête : l'utilisateur déjà vérifié, ou personne. */
export class IdentiteOidc implements Identite {
  readonly #utilisateur: Utilisateur | undefined
  constructor(utilisateur: Utilisateur | undefined) {
    this.#utilisateur = utilisateur
  }
  utilisateur(): Utilisateur | undefined {
    return this.#utilisateur
  }
}
