import { randomBytes } from 'node:crypto'
import type { ConfigurationBff } from './config'
import { desceller, effacerCookie, sceller, serialiserCookie } from './cookie'
import type { ClientOidc, EtatConnexion } from './oidc'
import { csrfValide, METHODES_SURES } from './securite'
import type { MagasinSessions, Session } from './sessions'

export const COOKIE_SESSION = 'cadre_session'
export const COOKIE_CONNEXION = 'cadre_connexion'
const DUREE_CONNEXION_S = 600
/** Marge avant échéance du jeton d'accès sous laquelle on le renouvelle. */
const MARGE_RENOUVELLEMENT_S = 30

/** Requête vue par le BFF, indépendante de Nitro (testable sans serveur). */
export type RequeteBff = {
  readonly methode: string
  readonly url: URL
  cookie(nom: string): string | undefined
  entete(nom: string): string | undefined
}

export type ReponseBff = {
  readonly statut: number
  readonly entetes: Readonly<Record<string, string>>
  readonly cookies: readonly string[]
  readonly corps?: unknown
}

export type DepsBff = {
  readonly config: ConfigurationBff
  readonly oidc: ClientOidc
  readonly magasin: MagasinSessions
  readonly maintenantS: () => number
}

/** Redirection interne uniquement : un chemin absolu du site, jamais une URL ni `//hote` (anti open-redirect). */
/** Cause journalisable d'un échec : un code du type `OAUTH_HTTP_REQUEST_FORBIDDEN` ou le nom de l'erreur, jamais un message. */
const causeSure = (e: unknown): string => {
  const brut = typeof e === 'object' && e !== null ? ((e as { code?: unknown }).code ?? (e as { name?: unknown }).name) : undefined
  return typeof brut === 'string' && /^\w{1,64}$/.test(brut) ? brut : 'inconnue'
}

/**
 * Diagnostic d'un échec d'échange du code, pour le journal serveur : codes seulement, jamais de message brut.
 * `erreur` est le code OAuth (`invalid_client`, `invalid_grant`, `invalid_scope`…), `aadsts` le code Microsoft
 * (`AADSTS7000215` : secret client invalide ; `AADSTS50011` : URI de redirection inconnue ; `AADSTS70011` : scope invalide).
 */
export const diagnosticEchange = (e: unknown): { cause: string; erreur?: string; aadsts?: string } => {
  const x = typeof e === 'object' && e !== null ? (e as { code?: unknown; name?: unknown; error?: unknown; error_description?: unknown }) : {}
  const brut = x.code ?? x.name
  const cause = typeof brut === 'string' && /^\w{1,64}$/.test(brut) ? brut : 'inconnue'
  const erreur = typeof x.error === 'string' && /^[a-z_]{1,64}$/.test(x.error) ? x.error : undefined
  const aadsts = typeof x.error_description === 'string' ? /AADSTS\d{4,8}/.exec(x.error_description)?.[0] : undefined
  return { cause, ...(erreur === undefined ? {} : { erreur }), ...(aadsts === undefined ? {} : { aadsts }) }
}

export const redirectionSure = (brut: string | null | undefined): string => {
  if (brut === undefined || brut === null || !/^\/(?![/\\])/.test(brut)) return '/'
  // Aucun caractère de contrôle (tabulation, CR, LF, NUL…) ni antislash : le navigateur les retire ou les convertit.
  for (const c of brut) {
    const code = c.codePointAt(0) ?? 0
    if (code < 0x20 || code === 0x7f || c === '\\') return '/'
  }
  return brut
}

const SANS_CACHE = { 'cache-control': 'no-store' } as const
const json = (statut: number, corps: unknown, cookies: readonly string[] = []): ReponseBff => ({
  statut,
  entetes: { ...SANS_CACHE, 'content-type': 'application/json' },
  cookies,
  corps,
})
const redirection = (location: string, cookies: readonly string[] = []): ReponseBff => ({
  statut: 302,
  entetes: { ...SANS_CACHE, location },
  cookies,
})

const html = (statut: number, corps: string): ReponseBff => ({
  statut,
  entetes: { ...SANS_CACHE, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" },
  cookies: [],
  corps,
})

/** Revendications du jeton d'accès sans aucune donnée personnelle : sert à comprendre un rôle absent. */
const REVENDICATIONS_UTILES = ['iss', 'aud', 'ver', 'tid', 'scp', 'roles', 'idtyp', 'azp', 'appid', 'acct'] as const
export const revendicationsSures = (jeton: string): Record<string, unknown> => {
  try {
    const morceau = jeton.split('.')[1] ?? ''
    const p = JSON.parse(Buffer.from(morceau, 'base64url').toString('utf8')) as Record<string, unknown>
    const utiles = Object.fromEntries(REVENDICATIONS_UTILES.filter((n) => n in p).map((n) => [n, p[n]]))
    const adresse = [p['email'], p['preferred_username'], p['upn']].find((x): x is string => typeof x === 'string')
    return { ...utiles, rolesPresents: 'roles' in p, domaine: adresse?.split('@')[1] ?? null, invite: typeof adresse === 'string' && adresse.includes('#EXT#'), noms: Object.keys(p).sort() }
  } catch {
    return { erreur: 'jeton_illisible' }
  }
}

export type Bff = ReturnType<typeof creerBff>

export const creerBff = (deps: DepsBff) => {
  const { config, oidc, magasin, maintenantS } = deps
  const optSession = { securise: config.securise, path: '/' }
  const optConnexion = { securise: config.securise, path: '/auth' }

  /** Session valide du cookie, sinon `undefined` (cookie altéré, expiré, session inconnue). */
  const sessionDe = async (req: RequeteBff): Promise<Session | undefined> => {
    const valeur = req.cookie(COOKIE_SESSION)
    if (valeur === undefined) return undefined
    const charge = desceller(COOKIE_SESSION, valeur, config.cleSession, maintenantS())
    if (charge === undefined || typeof charge['sid'] !== 'string') return undefined
    const s = await magasin.lire(charge['sid'])
    if (s === undefined) return undefined
    if (s.expireS <= maintenantS()) {
      await magasin.supprimer(s.id)
      return undefined
    }
    return s
  }

  /** Écriture : l'origine doit être la nôtre et le jeton CSRF de la session doit accompagner la requête. */
  const refusEcriture = (req: RequeteBff, s: Session): ReponseBff | undefined => {
    if ((METHODES_SURES as readonly string[]).includes(req.methode.toUpperCase())) return undefined
    const origine = req.entete('origin')
    const site = req.entete('sec-fetch-site')
    if ((origine !== undefined && origine !== new URL(config.urlPublique).origin) || site === 'cross-site') {
      return json(403, { erreur: 'origine_refusee' })
    }
    return csrfValide(req.entete('x-csrf-token'), s.csrf) ? undefined : json(403, { erreur: 'csrf_invalide' })
  }

  return {
    sessionDe,

    /** Contrôle d'une requête d'écriture vers l'API : 401 sans session, 403 sans origine ni jeton CSRF valides. */
    /** Détruit la session (l'API a refusé le jeton : révoqué ou invalide). */
    async terminerSession(req: RequeteBff): Promise<void> {
      const s = await sessionDe(req)
      if (s !== undefined) await magasin.supprimer(s.id)
    },

    async controlerEcriture(req: RequeteBff): Promise<ReponseBff | undefined> {
      const s = await sessionDe(req)
      if (s === undefined) return json(401, { erreur: 'non_authentifie' })
      return refusEcriture(req, s)
    },

    /** Démarre la connexion : état PKCE dans un cookie scellé de courte durée, puis redirection vers l'IdP. */
    async connexion(req: RequeteBff): Promise<ReponseBff> {
      let demarrage
      try {
        demarrage = await oidc.demarrer()
      } catch (e) {
        // IdP injoignable, émetteur ou client mal configuré : une page dédiée, jamais la page d'erreur de Nuxt (qui relancerait la connexion).
        console.error(JSON.stringify({ evenement: 'connexion_impossible', cause: causeSure(e) }))
        return redirection('/connexion-impossible')
      }
      const { url, etat } = demarrage
      const retour = redirectionSure(req.url.searchParams.get('retour'))
      const charge = { ...etat, retour, exp: maintenantS() + DUREE_CONNEXION_S }
      const cookie = serialiserCookie(COOKIE_CONNEXION, sceller(COOKIE_CONNEXION, charge, config.cleSession), {
        ...optConnexion,
        maxAgeS: DUREE_CONNEXION_S,
      })
      return redirection(url, [cookie])
    },

    /** Retour de l'IdP : échange du code, création d'une **nouvelle** session (pas de fixation), redirection interne. */
    async retour(req: RequeteBff): Promise<ReponseBff> {
      // Retour de la page de consentement administrateur de Microsoft : rien à échanger, on le dit simplement.
      if (req.url.searchParams.has('admin_consent') || req.url.searchParams.get('error') === 'access_denied') {
        const donne = req.url.searchParams.get('admin_consent')?.toLowerCase() === 'true'
        return html(200, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Consentement</title><body style="font-family:sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>${donne ? 'Consentement enregistré' : 'Consentement non donné'}</h1><p>${donne ? 'Retournez dans le hub et cliquez sur « J\'ai donné le consentement », puis ouvrez Cadre.' : 'Microsoft n\'a pas enregistré le consentement.'}</p><p><a href="/">Ouvrir Cadre</a></p>`)
      }
      const effacerConnexion = effacerCookie(COOKIE_CONNEXION, optConnexion)
      const brut = req.cookie(COOKIE_CONNEXION)
      const charge = brut === undefined ? undefined : desceller(COOKIE_CONNEXION, brut, config.cleSession, maintenantS())
      if (
        charge === undefined ||
        typeof charge['state'] !== 'string' ||
        typeof charge['nonce'] !== 'string' ||
        typeof charge['verifier'] !== 'string'
      ) {
        // Jamais de JSON brut au navigateur (securite.md) : une page lisible, avec un bouton pour réessayer (rejeu 19/12, F1).
        return redirection('/connexion-impossible?motif=echec', [effacerConnexion])
      }
      const etat: EtatConnexion = { state: charge['state'], nonce: charge['nonce'], verifier: charge['verifier'] }
      let jetons
      try {
        jetons = await oidc.echanger(req.url, etat)
      } catch (e) {
        // Sans cette ligne, un secret erroné, une URI de redirection inconnue ou un scope refusé sont indiscernables.
        console.error(JSON.stringify({ evenement: 'connexion_refusee', ...diagnosticEchange(e) }))
        return redirection('/connexion-impossible?motif=echec', [effacerConnexion])
      }
      const ancienne = await sessionDe(req)
      if (ancienne !== undefined) await magasin.supprimer(ancienne.id)
      const id = randomBytes(32).toString('base64url')
      const expireS = maintenantS() + config.dureeSessionS
      await magasin.ecrire({
        id,
        jetons,
        utilisateur: { sub: jetons.sub, nom: jetons.nom },
        csrf: randomBytes(32).toString('base64url'),
        expireS,
      })
      const cookie = serialiserCookie(COOKIE_SESSION, sceller(COOKIE_SESSION, { sid: id, exp: expireS }, config.cleSession), {
        ...optSession,
        maxAgeS: config.dureeSessionS,
      })
      return redirection(redirectionSure(typeof charge['retour'] === 'string' ? charge['retour'] : undefined), [cookie, effacerConnexion])
    },

    /** Détruit la session ici et indique où terminer la session de l'IdP (jamais de jeton dans la réponse). */
    async deconnexion(req: RequeteBff): Promise<ReponseBff> {
      const s = await sessionDe(req)
      if (s !== undefined) {
        const refus = refusEcriture(req, s)
        if (refus !== undefined) return refus
        await magasin.supprimer(s.id)
      }
      const ailleurs = await oidc.urlDeconnexion(s?.jetons.idToken)
      return json(200, { redirection: ailleurs ?? '/' }, [effacerCookie(COOKIE_SESSION, optSession)])
    },

    /** Diagnostic lisible sur téléphone : revendications utiles du jeton de la session (jamais le jeton, sub ni oid). */
    async diagnostic(req: RequeteBff): Promise<ReponseBff> {
      const s = await sessionDe(req)
      if (s === undefined) return json(401, { erreur: 'non_connecte' })
      return json(200, revendicationsSures(s.jetons.accessToken))
    },

    /** État de connexion pour le front : nom d'affichage et jeton CSRF, jamais de jeton OIDC. */
    async session(req: RequeteBff): Promise<ReponseBff> {
      const s = await sessionDe(req)
      if (s === undefined) return json(200, { connecte: false })
      return json(200, { connecte: true, utilisateur: { nom: s.utilisateur.nom }, csrf: s.csrf })
    },

    /**
     * Jeton d'accès à présenter à l'API, renouvelé s'il est près d'échoir.
     * Session absente, expirée ou renouvellement impossible : `undefined` (la session est alors détruite).
     */
    async jetonPourApi(req: RequeteBff): Promise<{ readonly jeton: string; readonly session: Session } | undefined> {
      const s = await sessionDe(req)
      if (s === undefined) return undefined
      if (s.jetons.expireS - MARGE_RENOUVELLEMENT_S > maintenantS()) return { jeton: s.jetons.accessToken, session: s }
      if (s.jetons.refreshToken === undefined) {
        await magasin.supprimer(s.id)
        return undefined
      }
      try {
        const neufs = await oidc.renouveler(s.jetons.refreshToken)
        const renouvelee: Session = { ...s, jetons: { ...neufs, sub: s.utilisateur.sub, nom: s.utilisateur.nom } }
        await magasin.ecrire(renouvelee)
        return { jeton: neufs.accessToken, session: renouvelee }
      } catch {
        await magasin.supprimer(s.id)
        return undefined
      }
    },
  }
}
