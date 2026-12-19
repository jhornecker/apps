import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto'
import { COOKIE_SESSION, redirectionSure, type ReponseBff, type RequeteBff } from './bff'
import { ErreurConfigurationBff, type ConfigurationBff } from './config'
import { sceller, serialiserCookie } from './cookie'
import type { MagasinSessions } from './sessions'

/**
 * Session d'essai (TECH-E03-P01a, filet Playwright) : une session Cadre ouverte SANS IdP, pour le développement et la CI seulement.
 *
 * Le BFF joue alors son propre émetteur OIDC minimal sous `<url publique>/auth/essai` : un document de découverte et un JWKS (clé ES256
 * tirée au démarrage, jamais écrite). `GET /auth/essai/session?role=architecte` signe un jeton d'accès pour un utilisateur fictif et pose
 * la session comme le ferait le retour de l'IdP. L'API, configurée avec `CADRE_OIDC_ISSUER=<url publique>/auth/essai`, vérifie ce jeton
 * exactement comme un jeton de l'IdP (signature, `iss`, `aud`, `exp`, groupes) : rien ne change côté API.
 *
 * Garde-fous : `CADRE_SESSION_ESSAI=actif` est REFUSÉ (démarrage impossible) si `NODE_ENV=production` ou si l'URL publique n'est pas
 * `http://localhost` / `http://127.0.0.1`. Sans la variable, les routes `/auth/essai/*` répondent 404.
 */
export const ROLES_ESSAI = ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'] as const
export type RoleEssai = (typeof ROLES_ESSAI)[number]

/** Groupe porté par le jeton d'essai pour un rôle : à déclarer côté API (`CADRE_GROUPES_ARCHITECTE=cadre-essai-architecte`…). */
export const groupeEssai = (role: RoleEssai): string => `cadre-essai-${role}`

export type ReglageEssai = { readonly emetteur: string; readonly audience: string }

type Env = Readonly<Record<string, string | undefined>>

/**
 * Lit `CADRE_SESSION_ESSAI` : `undefined` si absente ou `inactif` ; lève `ErreurConfigurationBff` (démarrage refusé) si elle vaut
 * `actif` hors développement local, ou toute autre valeur.
 */
export const lireReglageEssai = (env: Env, config: Pick<ConfigurationBff, 'urlPublique'>): ReglageEssai | undefined => {
  const brut = env['CADRE_SESSION_ESSAI']?.trim() ?? ''
  if (brut === '' || brut === 'inactif') return undefined
  if (brut !== 'actif') throw new ErreurConfigurationBff('CADRE_SESSION_ESSAI invalide : actif ou inactif attendu.')
  if (env['NODE_ENV'] === 'production') {
    throw new ErreurConfigurationBff('CADRE_SESSION_ESSAI=actif est refusé en production (NODE_ENV=production) : session d\'essai réservée au développement et à la CI.')
  }
  const url = new URL(config.urlPublique)
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new ErreurConfigurationBff('CADRE_SESSION_ESSAI=actif exige une URL publique http://localhost ou http://127.0.0.1 : session d\'essai réservée au développement et à la CI.')
  }
  const audience = env['CADRE_OIDC_AUDIENCE']?.trim()
  return { emetteur: `${config.urlPublique}/auth/essai`, audience: audience === undefined || audience === '' ? 'cadre-essai' : audience }
}

const b64 = (v: unknown): string => Buffer.from(JSON.stringify(v)).toString('base64url')

export type DepsEssai = {
  readonly config: ConfigurationBff
  readonly reglage: ReglageEssai
  readonly magasin: MagasinSessions
  readonly maintenantS: () => number
  /** Clé privée ES256 (tests) ; par défaut tirée au démarrage, en mémoire seulement. */
  readonly clePrivee?: KeyObject
}

export type SessionEssai = ReturnType<typeof creerSessionEssai>

export const creerSessionEssai = (deps: DepsEssai) => {
  const { config, reglage, magasin, maintenantS } = deps
  const clePrivee = deps.clePrivee ?? createPrivateKey(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'pem', type: 'pkcs8' }))
  const kid = randomBytes(8).toString('hex')
  const jwk = { ...createPublicKey(clePrivee).export({ format: 'jwk' }), kid, alg: 'ES256', use: 'sig' }
  const json = (statut: number, corps: unknown, cookies: readonly string[] = []): ReponseBff => ({
    statut,
    entetes: { 'cache-control': 'no-store', 'content-type': 'application/json' },
    cookies,
    corps,
  })

  const signer = (role: RoleEssai, expS: number): string => {
    const maintenant = maintenantS()
    const charge = {
      iss: reglage.emetteur,
      aud: reglage.audience,
      sub: `essai.${role}`,
      name: `Essai ${role}`,
      groups: [groupeEssai(role)],
      iat: maintenant,
      exp: expS,
    }
    const entree = `${b64({ alg: 'ES256', typ: 'JWT', kid })}.${b64(charge)}`
    const signature = sign('sha256', Buffer.from(entree), { key: clePrivee, dsaEncoding: 'ieee-p1363' })
    return `${entree}.${signature.toString('base64url')}`
  }

  return {
    decouverte: (): ReponseBff => json(200, { issuer: reglage.emetteur, jwks_uri: `${reglage.emetteur}/jwks`, id_token_signing_alg_values_supported: ['ES256'] }),
    jwks: (): ReponseBff => json(200, { keys: [jwk] }),
    /** Ouvre une session d'essai (nouvelle session, cookie scellé) pour le rôle demandé, puis redirige en interne. */
    async ouvrir(req: RequeteBff): Promise<ReponseBff> {
      const demande = req.url.searchParams.get('role') ?? 'architecte'
      const role = ROLES_ESSAI.find((r) => r === demande)
      if (role === undefined) return json(400, { erreur: 'role_inconnu' })
      const expireS = maintenantS() + config.dureeSessionS
      const id = randomBytes(32).toString('base64url')
      await magasin.ecrire({
        id,
        jetons: { accessToken: signer(role, expireS), expireS, sub: `essai.${role}`, nom: `Essai ${role}` },
        utilisateur: { sub: `essai.${role}`, nom: `Essai ${role}` },
        csrf: randomBytes(32).toString('base64url'),
        expireS,
      })
      const cookie = serialiserCookie(COOKIE_SESSION, sceller(COOKIE_SESSION, { sid: id, exp: expireS }, config.cleSession), {
        securise: config.securise,
        path: '/',
        maxAgeS: config.dureeSessionS,
      })
      return { statut: 302, entetes: { 'cache-control': 'no-store', location: redirectionSure(req.url.searchParams.get('retour')) }, cookies: [cookie] }
    },
  }
}
