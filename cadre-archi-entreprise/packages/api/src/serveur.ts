import type { Identite, JournalAcces, Utilisateur } from '@cadre/application'
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'

declare module 'fastify' {
  interface FastifyRequest {
    /** Identité de la requête : à passer aux use cases composés pour cette requête. */
    identite: Identite
  }
}

export type OptionsServeur = {
  /** Vérifie un jeton d'accès ; `undefined` si invalide. Absent : toute route protégée refuse (échec sûr). */
  readonly authentifier?: (jeton: string) => Promise<Utilisateur | undefined>
  readonly debit?: { readonly max: number; readonly fenetreMs: number }
  readonly hsts?: boolean
}

/** Routes sans jeton : sonde de santé du conteneur uniquement. */
const ROUTES_PUBLIQUES: ReadonlySet<string> = new Set(['/sante'])

const AUCUNE_IDENTITE: Identite = { utilisateur: () => undefined }

/** Limite plus stricte à poser sur une route coûteuse (LLM, import) : `{ config: limiteStricte(5, 60_000) }`. */
export const limiteStricte = (max: number, fenetreMs: number): { rateLimit: { max: number; timeWindow: number } } => ({
  rateLimit: { max, timeWindow: fenetreMs },
})

const jetonBearer = (req: FastifyRequest): string | undefined => {
  const m = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(req.headers.authorization ?? '')
  return m?.[1]
}

/** Journal des refus d'accès : une ligne JSON par refus, sans donnée sensible (voir `RefusAcces`). */
export const journalAccesJson = (ecrire: (ligne: string) => void = (l) => console.warn(l)): JournalAcces => ({
  refus: (refus) => ecrire(JSON.stringify({ evenement: 'acces_refuse', ...refus })),
})

export const creerServeur = async (options: OptionsServeur = {}): Promise<FastifyInstance> => {
  // Pas de logs de requêtes : ils porteraient les en-têtes (jeton) en cas de mise au point.
  const serveur = Fastify({ logger: false, bodyLimit: 1_048_576 })

  serveur.decorateRequest('identite', undefined as unknown as Identite)
  serveur.addHook('onRequest', async (req, reponse) => {
    req.identite = AUCUNE_IDENTITE
    const chemin = req.url.split('?')[0] ?? ''
    if (ROUTES_PUBLIQUES.has(chemin)) return
    const jeton = jetonBearer(req)
    const utilisateur = jeton === undefined || options.authentifier === undefined ? undefined : await options.authentifier(jeton)
    if (utilisateur === undefined) {
      return reponse.code(401).header('www-authenticate', 'Bearer').send({ erreur: 'non_authentifie' })
    }
    req.identite = { utilisateur: () => utilisateur }
  })

  // CORS fermé : aucun plugin CORS, donc aucun `Access-Control-*`. L'API n'est jointe que par le BFF.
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

  if (options.debit !== undefined) {
    // Après l'authentification (preHandler) : la clé est l'utilisateur, pas l'IP du BFF qui les porte tous.
    await serveur.register(rateLimit, {
      global: true,
      hook: 'preHandler',
      max: options.debit.max,
      timeWindow: options.debit.fenetreMs,
      keyGenerator: (req) => req.identite.utilisateur()?.id ?? req.ip,
      allowList: (req) => ROUTES_PUBLIQUES.has(req.url.split('?')[0] ?? ''),
    })
  }

  serveur.get('/sante', async () => ({ statut: 'ok' as const }))
  /** Identité et rôles de l'appelant, pour que le front masque ce qui ne lui est pas permis (le contrôle reste dans les use cases). */
  serveur.get('/moi', async (req) => {
    const u = req.identite.utilisateur()
    return { id: u?.id ?? null, roles: u?.roles ?? [] }
  })
  return serveur
}
