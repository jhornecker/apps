import type { Identite, Registre, Utilisateur } from '@cadre/application'
import { assainirChampsJournal } from '@cadre/domaine'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify'
import { compteurEchecs, LIMITES_MCP } from './limites.ts'
import { PERIMETRE_V1, type PerimetreMcp } from './perimetre.ts'
import { scopesDuJeton } from './scopes.ts'
import type { CasLotsMcp, EcritureMcp } from './outils-ecriture.ts'
import { traiterCorps, type AppelJournalise } from './protocole.ts'

declare module 'fastify' {
  interface FastifyRequest {
    /** Porteur du jeton, vérifié ; absent sur les routes publiques. */
    porteur: Utilisateur | undefined
  }
}

export type OptionsServeurMcp = {
  /** Vérifie un jeton (signature, émetteur, audience MCP, expiration) ; `undefined` si invalide. Le même vérificateur que l'API. */
  readonly authentifier: (jeton: string) => Promise<Utilisateur | undefined>
  /** Registre d'outils lié aux use cases composés pour cette identité (et seulement elle). */
  readonly fabriqueRegistre: (identite: Identite) => Registre
  /** URL publique du point d'accès MCP (`https://…/mcp`) : identifiant de la ressource protégée (RFC 9728). */
  readonly url: string
  /** Émetteur de l'IdP, annoncé aux clients comme serveur d'autorisation. */
  readonly emetteur: string
  readonly scopes?: readonly string[]
  readonly perimetre?: PerimetreMcp
  /** Écriture par lots (UX-E14) : absente = le service reste en lecture seule. Les outils ne sont offerts qu'aux jetons qui portent le scope. */
  readonly ecriture?: EcritureMcp & { readonly cas: (identite: Identite) => CasLotsMcp }
  readonly debit: { readonly max: number; readonly fenetreMs: number }
  /** Origines navigateur permises (`Origin`) ; par défaut aucune : un en-tête `Origin` inconnu est refusé (DNS rebinding). */
  readonly origines?: readonly string[]
  readonly hsts?: boolean
  /** Journal d'exploitation : une ligne d'objet simple par événement (jamais de contenu). */
  readonly journaliser?: (ligne: Record<string, string | number | boolean>) => void
}

const ROUTES_PUBLIQUES: ReadonlySet<string> = new Set(['/sante', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'])
const CHEMIN_MCP = '/mcp'

const jetonBearer = (req: FastifyRequest): string | undefined => /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(req.headers.authorization ?? '')?.[1]

const erreurRpc = (code: number, message: string) => ({ jsonrpc: '2.0' as const, id: null, error: { code, message } })

export const creerServeurMcp = async (options: OptionsServeurMcp): Promise<FastifyInstance> => {
  const perimetre = options.perimetre ?? PERIMETRE_V1
  const journaliser = options.journaliser ?? ((l) => console.warn(JSON.stringify(assainirChampsJournal(l))))
  const url = new URL(options.url)
  // Métadonnées de la ressource protégée : annoncées dans `WWW-Authenticate` pour que le client trouve l'IdP.
  const urlMetadonnees = `${url.origin}/.well-known/oauth-protected-resource${url.pathname === '/' ? '' : url.pathname}`
  const defi = (invalide: boolean): string => `Bearer ${invalide ? 'error="invalid_token", ' : ''}resource_metadata="${urlMetadonnees}"`

  // Pas de logs de requêtes : ils porteraient les en-têtes (jeton).
  // Écriture active : `preparer_lot` porte jusqu'à 200 opérations (512 Ko, LLD § 7).
  const corpsMax = options.ecriture === undefined ? LIMITES_MCP.corpsOctets : 512 * 1024
  const serveur = Fastify({ logger: false, bodyLimit: corpsMax })
  // Le corps est lu en texte puis analysé à la main : une erreur de JSON est une erreur JSON-RPC (-32700), pas une erreur Fastify.
  serveur.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, corps, fait) => fait(null, corps))

  const echecs = compteurEchecs(options.debit.max, options.debit.fenetreMs)
  serveur.decorateRequest('porteur', undefined)
  serveur.addHook('onRequest', async (req, reponse) => {
    const chemin = req.url.split('?')[0] ?? ''
    if (chemin === '/sante') return
    // Un navigateur envoie `Origin` : seule une origine déclarée passe. Les clients MCP natifs n'en envoient pas.
    const origine = req.headers.origin
    if (origine !== undefined && !(options.origines ?? []).includes(origine)) {
      journaliser({ evenement: 'mcp_refus', raison: 'origine' })
      return reponse.code(403).send({ erreur: 'origine_refusee' })
    }
    if (ROUTES_PUBLIQUES.has(chemin)) return
    if (echecs.bloque(req.ip)) return reponse.code(429).send({ erreur: 'trop_de_requetes' })
    const jeton = jetonBearer(req)
    const porteur = jeton === undefined ? undefined : await options.authentifier(jeton)
    if (porteur === undefined) {
      journaliser({ evenement: 'mcp_refus', raison: jeton === undefined ? 'jeton_absent' : 'jeton_invalide' })
      if (echecs.depasse(req.ip)) return reponse.code(429).send({ erreur: 'trop_de_requetes' })
      return reponse.code(401).header('www-authenticate', defi(jeton !== undefined)).send({ erreur: 'non_authentifie' })
    }
    // Défense en profondeur (LLD idéation § 3.1) : une personne sans rôle Cadre n'a pas de MCP, même si chaque outil la refuserait aussi.
    if (porteur.roles.length === 0) {
      journaliser({ evenement: 'mcp_refus', raison: 'aucun_role' })
      return reponse.code(403).send({ erreur: 'aucun_role' })
    }
    req.porteur = porteur
  })

  serveur.setErrorHandler((e, _req, reponse) => {
    const code = (e as { code?: string }).code
    if ((e as { statusCode?: number }).statusCode === 429) {
      journaliser({ evenement: 'mcp_refus', raison: 'debit' })
      return reponse.code(429).send({ erreur: 'trop_de_requetes' })
    }
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE') return reponse.code(413).send(erreurRpc(-32600, 'corps trop gros'))
    if (code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') return reponse.code(415).send(erreurRpc(-32600, 'content-type application/json attendu'))
    if (code?.startsWith('FST_ERR_CTP_') === true) return reponse.code(400).send(erreurRpc(-32600, 'requête invalide'))
    return reponse.code(500).send(erreurRpc(-32603, 'erreur interne'))
  })

  // CORS fermé : aucun plugin CORS, donc aucun `Access-Control-*`.
  serveur.addHook('onSend', async (_req, reponse, charge) => {
    reponse.headers({
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
      ...(options.hsts === true ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
    })
    return charge
  })

  // Après l'authentification : la clé est le porteur du jeton, pas l'IP du proxy qui les porte tous.
  await serveur.register(rateLimit, {
    global: true,
    hook: 'preHandler',
    max: options.debit.max,
    timeWindow: options.debit.fenetreMs,
    keyGenerator: (req) => req.porteur?.id ?? req.ip,
    allowList: (req) => ROUTES_PUBLIQUES.has(req.url.split('?')[0] ?? ''),
  })

  serveur.get('/sante', async () => ({ statut: 'ok' as const }))

  const metadonnees = async () => ({
    resource: options.url,
    authorization_servers: [options.emetteur],
    bearer_methods_supported: ['header'],
    ...(options.scopes === undefined || options.scopes.length === 0 ? {} : { scopes_supported: options.scopes }),
    resource_name: options.ecriture === undefined ? 'Cadre (MCP, lecture seule)' : 'Cadre (MCP)',
  })
  serveur.get('/.well-known/oauth-protected-resource', metadonnees)
  serveur.get('/.well-known/oauth-protected-resource/mcp', metadonnees)

  serveur.post(CHEMIN_MCP, { bodyLimit: corpsMax }, async (req, reponse) => {
    const porteur = req.porteur
    // Garde-fou : l'authentification est faite par le hook ; sans porteur on ne compose rien.
    if (porteur === undefined) return reponse.code(401).header('www-authenticate', defi(false)).send({ erreur: 'non_authentifie' })
    if (!/^application\/json(\s*;|$)/i.test(req.headers['content-type'] ?? '')) return reponse.code(415).send(erreurRpc(-32600, 'content-type application/json attendu'))
    let corps: unknown
    try {
      corps = JSON.parse(typeof req.body === 'string' ? req.body : '')
    } catch {
      return reponse.code(400).send(erreurRpc(-32700, 'JSON invalide'))
    }
    // Identité du porteur : les use cases composés pour elle contrôlent son rôle. Aucun compte de service.
    const identite: Identite = { utilisateur: () => porteur }
    const sortie = await traiterCorps(corps, {
      utilisateur: porteur,
      registre: options.fabriqueRegistre(identite),
      perimetre,
      ecriture: options.ecriture !== undefined && scopesDuJeton(jetonBearer(req) ?? '').includes(options.ecriture.scope)
        ? { cas: options.ecriture.cas(identite), config: options.ecriture }
        : undefined,
      journaliser: (a: AppelJournalise) => journaliser({ evenement: 'mcp_appel', ...a }),
    })
    if (sortie.corps === undefined) return reponse.code(sortie.statut).send()
    return reponse.code(sortie.statut).type('application/json').send(sortie.corps)
  })

  // Pas de flux serveur ni de session en v1 : GET (flux SSE) et DELETE (fin de session) ne sont pas offerts.
  for (const methode of ['GET', 'DELETE'] as const) {
    serveur.route({ method: methode, url: CHEMIN_MCP, handler: async (_req, reponse) => reponse.code(405).header('allow', 'POST').send({ erreur: 'methode_non_permise' }) })
  }
  return serveur
}
