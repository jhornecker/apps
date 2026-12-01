import type { Identite, Utilisateur } from '@cadre/application'
import { ROLES, type Role } from '@cadre/domaine'
import { createRemoteJWKSet, decodeJwt, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose'

export type ConfigurationJetons = {
  readonly emetteur: string
  readonly audience: string
  readonly claimGroupes: string
  /** Identifiants de groupes de l'IdP, par rôle. */
  readonly groupes: Readonly<Record<Role, readonly string[]>>
}

const groupesRecus = (groupes: unknown): string[] => {
  if (Array.isArray(groupes)) return groupes.filter((g): g is string => typeof g === 'string')
  if (typeof groupes === 'string') return [groupes]
  return []
}

/** Rôles d'un utilisateur : union des rôles dont au moins un groupe correspond. Sans groupe reconnu : aucun rôle. */
export const rolesDepuisGroupes = (groupes: unknown, config: Pick<ConfigurationJetons, 'groupes'>): readonly Role[] => {
  const recus = new Set(groupesRecus(groupes))
  return ROLES.filter((role) => config.groupes[role].some((g) => recus.has(g)))
}

/**
 * Diagnostic d'un jeton, pour le développement seulement : raison du refus et revendications **décodées sans signature**
 * (jamais le jeton, qui resterait un identifiant utilisable). Liste blanche de revendications, aucune donnée de profil.
 */
export type DiagnosticJeton = {
  readonly resultat: 'accepte' | 'refuse'
  /** Code d'erreur de `jose` (`ERR_JWT_CLAIM_VALIDATION_FAILED`, `ERR_JWT_EXPIRED`, `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`…). */
  readonly raison?: string
  /** Revendication en cause (`aud`, `iss`, `exp`…) pour une validation de revendication. */
  readonly revendicationEnCause?: string
  readonly attendu: { readonly iss: string; readonly aud: string; readonly revendicationDesRoles: string }
  readonly enTete?: Record<string, unknown>
  readonly revendications?: Record<string, unknown>
  readonly roles?: readonly Role[]
}

const REVENDICATIONS_UTILES = ['iss', 'aud', 'sub', 'oid', 'tid', 'ver', 'azp', 'appid', 'scp', 'roles', 'exp', 'iat', 'nbf'] as const

const decrireJeton = (jeton: string, revendicationDesRoles: string): Pick<DiagnosticJeton, 'enTete' | 'revendications'> => {
  const resultat: { enTete?: Record<string, unknown>; revendications?: Record<string, unknown> } = {}
  try {
    const h = decodeProtectedHeader(jeton)
    resultat.enTete = { alg: h.alg, ...(h.typ === undefined ? {} : { typ: h.typ }), ...(h.kid === undefined ? {} : { kid: h.kid }) }
  } catch {
    // En-tête illisible : pas un JWT.
  }
  try {
    const p = decodeJwt(jeton) as Record<string, unknown>
    const garde: Record<string, unknown> = {}
    for (const cle of [...REVENDICATIONS_UTILES, revendicationDesRoles]) {
      const v = p[cle]
      if (v === undefined) continue
      garde[cle] = Array.isArray(v) ? v.slice(0, 20) : v
    }
    for (const cle of ['exp', 'iat', 'nbf']) {
      const v = garde[cle]
      if (typeof v === 'number') garde[`${cle}_iso`] = new Date(v * 1000).toISOString()
    }
    resultat.revendications = garde
  } catch {
    // Charge illisible.
  }
  return resultat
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
  options: {
    readonly cles?: JWTVerifyGetKey
    readonly fetchJson?: (url: string) => Promise<unknown>
    /** Diagnostic de chaque jeton (développement) : l'appelant décide de l'activer et de la sortie. */
    readonly diagnostic?: (d: DiagnosticJeton) => void
  } = {},
): ((jeton: string) => Promise<Utilisateur | undefined>) => {
  let jwks: Promise<JWTVerifyGetKey> | undefined
  const cles = (): Promise<JWTVerifyGetKey> => {
    if (options.cles !== undefined) return Promise.resolve(options.cles)
    jwks ??= (async () => {
      const lire = options.fetchJson ?? (async (url: string) => (await fetch(url, { signal: AbortSignal.timeout(5000) })).json())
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
  const attendu = { iss: config.emetteur, aud: config.audience, revendicationDesRoles: config.claimGroupes }
  const signaler = (d: Omit<DiagnosticJeton, 'attendu'>): void => {
    try {
      options.diagnostic?.({ ...d, attendu })
    } catch {
      // Un diagnostic défaillant ne doit jamais changer la décision d'accès.
    }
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
      if (typeof payload.sub !== 'string' || payload.sub === '') {
        signaler({ resultat: 'refuse', raison: 'sub_absent', ...(options.diagnostic === undefined ? {} : decrireJeton(jeton, config.claimGroupes)) })
        return undefined
      }
      const roles = rolesDepuisGroupes(payload[config.claimGroupes], config)
      if (options.diagnostic !== undefined) signaler({ resultat: 'accepte', roles, ...decrireJeton(jeton, config.claimGroupes) })
      return { id: payload.sub, roles }
    } catch (e) {
      if (options.diagnostic !== undefined) {
        const x = e as { code?: unknown; claim?: unknown }
        signaler({
          resultat: 'refuse',
          raison: typeof x.code === 'string' ? x.code : 'erreur_de_verification',
          ...(typeof x.claim === 'string' ? { revendicationEnCause: x.claim } : {}),
          ...decrireJeton(jeton, config.claimGroupes),
        })
      }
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
