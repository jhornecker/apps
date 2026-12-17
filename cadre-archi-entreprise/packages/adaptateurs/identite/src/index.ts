import { ErreurDomaineNonAutorise, type Identite, type Utilisateur } from '@cadre/application'
import { adresseDansDomaines, normaliserAdresse, ROLES, type Role } from '@cadre/domaine'
import { createRemoteJWKSet, decodeJwt, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose'

export type ConfigurationJetons = {
  readonly emetteur: string
  readonly audience: string
  readonly claimGroupes: string
  /** Identifiants de groupes de l'IdP, par rôle. */
  readonly groupes: Readonly<Record<Role, readonly string[]>>
  /**
   * Domaines de messagerie autorisés (UX-E15-F08, `CADRE_DOMAINES_AUTORISES`, déjà normalisés) : absents ou vides, aucun filtre (comportement d'origine).
   * Sinon un jeton dont l'adresse (`email`, à défaut `preferred_username`) n'est pas dans l'un d'eux, ou dont `email_verified` vaut faux, est refusé
   * par `ErreurDomaineNonAutorise`.
   */
  readonly domainesAutorises?: readonly string[] | undefined
}

/** Raison d'un refus de domaine, pour le journal : jamais l'adresse, seulement son domaine quand il y en a un. */
export type RefusDomaine = { readonly raison: 'adresse_absente' | 'email_non_verifie' | 'domaine_non_autorise'; readonly domaine?: string }

/** Adresse portée par le jeton : `email`, sinon `preferred_username` s'il a la forme d'une adresse. */
const adresseDuJeton = (payload: Record<string, unknown>): string | undefined => {
  for (const cle of ['email', 'preferred_username']) {
    const v = payload[cle]
    if (typeof v === 'string' && v.trim() !== '') return v
  }
  return undefined
}

/** Contrôle F08 : `undefined` si le jeton est admis, sinon la raison du refus. */
export const controlerDomaineDuJeton = (payload: Record<string, unknown>, domaines: readonly string[]): RefusDomaine | undefined => {
  if (domaines.length === 0) return undefined
  const verifie = payload['email_verified']
  if (verifie === false || verifie === 'false') return { raison: 'email_non_verifie' }
  const brut = adresseDuJeton(payload)
  const adresse = brut === undefined ? undefined : normaliserAdresse(brut)
  if (adresse === undefined) return { raison: 'adresse_absente' }
  if (!adresseDansDomaines(adresse, domaines)) return { raison: 'domaine_non_autorise', domaine: adresse.slice(adresse.indexOf('@') + 1) }
  return undefined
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

/** Exécute un rappel de journal ou de diagnostic : une défaillance ne change jamais la décision d'accès. */
const ignorerErreur = (rappel: () => void): void => {
  try {
    rappel()
  } catch {
    // Volontairement ignorée.
  }
}

const diagnosticRefusVerification = (e: unknown, jeton: string, claimGroupes: string): Omit<DiagnosticJeton, 'attendu'> => {
  const x = e as { code?: unknown; claim?: unknown }
  return {
    resultat: 'refuse',
    raison: typeof x.code === 'string' ? x.code : 'erreur_de_verification',
    ...(typeof x.claim === 'string' ? { revendicationEnCause: x.claim } : {}),
    ...decrireJeton(jeton, claimGroupes),
  }
}

/** Algorithmes asymétriques seulement : jamais `none`, jamais HS* (clé partagée). */
const ALGORITHMES = ['RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'ES512', 'EdDSA']

/**
 * Vérifie un jeton d'accès (signature par les clés de l'émetteur, `iss`, `aud`, `exp`) et en tire l'utilisateur.
 * Retourne `undefined` pour tout jeton invalide, sans détail (rien à apprendre à un appelant hostile) ; seul un jeton VALIDE d'une adresse hors
 * `domainesAutorises` lève `ErreurDomaineNonAutorise`.
 * `cles` est injectable pour les tests ; par défaut, le JWKS de l'émetteur est découvert paresseusement.
 */
export const creerVerificateurJetons = (
  config: ConfigurationJetons,
  options: {
    readonly cles?: JWTVerifyGetKey
    readonly fetchJson?: (url: string) => Promise<unknown>
    /** Diagnostic de chaque jeton (développement) : l'appelant décide de l'activer et de la sortie. */
    readonly diagnostic?: (d: DiagnosticJeton) => void
    /** Journal d'un refus de domaine (F08) : raison et domaine seulement, jamais l'adresse complète ni le jeton. */
    readonly refusDomaine?: (r: RefusDomaine) => void
    /**
     * Jeton valide mais sans aucun rôle Cadre : revendications utiles (émetteur, audience, version, scopes, rôles reçus) et
     * NOMS des revendications présentes, jamais le jeton ni les valeurs personnelles. Sert à comprendre un rôle « perdu ».
     */
    readonly sansRole?: (d: { readonly revendications: Record<string, unknown>; readonly noms: readonly string[]; readonly attendu: DiagnosticJeton['attendu'] }) => void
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
    // Un diagnostic défaillant ne doit jamais changer la décision d'accès.
    ignorerErreur(() => options.diagnostic?.({ ...d, attendu }))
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
      const refus = controlerDomaineDuJeton(payload, config.domainesAutorises ?? [])
      if (refus !== undefined) {
        ignorerErreur(() => options.refusDomaine?.(refus))
        throw new ErreurDomaineNonAutorise()
      }
      const roles = rolesDepuisGroupes(payload[config.claimGroupes], config)
      if (roles.length === 0) {
        try {
          const { revendications } = decrireJeton(jeton, config.claimGroupes)
          const sansIdentifiants = Object.fromEntries(Object.entries(revendications ?? {}).filter(([nom]) => nom !== 'sub' && nom !== 'oid'))
          options.sansRole?.({ revendications: sansIdentifiants, noms: Object.keys(payload).sort(), attendu })
        } catch {
          // Un journal défaillant ne change jamais la décision d'accès.
        }
      }
      if (options.diagnostic !== undefined) signaler({ resultat: 'accepte', roles, ...decrireJeton(jeton, config.claimGroupes) })
      const oid = payload['oid']
      const nom = typeof payload['name'] === 'string' ? payload['name'].trim().slice(0, 120) : ''
      return { id: payload.sub, roles, ...(typeof oid === 'string' && oid !== '' ? { idAnnuaire: oid } : {}), ...(nom === '' ? {} : { nom }) }
    } catch (e) {
      // Jeton valide mais adresse hors domaines : l'appelant le distingue d'un jeton invalide (403 et non 401).
      if (e instanceof ErreurDomaineNonAutorise) throw e
      if (options.diagnostic !== undefined) signaler(diagnosticRefusVerification(e, jeton, config.claimGroupes))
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
