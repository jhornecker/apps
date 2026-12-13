import { AnnuairePersonnesAucun, chargementEnCours, ErreurDomaineNonAutorise, type AnnuairePersonnes, type Identite, type Journal, type JournalAcces, type Telemetrie, type Utilisateur } from '@cadre/application'
import { assainirChampsJournal, METHODES_HTTP } from '@cadre/domaine'
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { enregistrerRoutes, type DepsRoutes } from './routes.ts'
import { decrire, noterRouteFastify } from './catalogue.ts'
import { enregistrerSwagger, estRouteSwagger } from './swagger.ts'
import { enregistrerRoutesPersonnes } from './routes-personnes.ts'
import { routeSansRole } from './routes-sans-role.ts'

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
  /** Adaptateurs des use cases : sans eux, seules `/sante` et `/moi` existent. */
  readonly application?: DepsRoutes
  /** Observabilité (L5-E02) : une mesure et une ligne de journal par requête, sans URL, en-tête, corps ni utilisateur. Absente : rien n'est mesuré. */
  readonly telemetrie?: Telemetrie
  /** Annuaire des personnes du client (UX-E15-F07) et nom d'affichage du client ; sans annuaire (`aucun`), l'écran Utilisateurs est fermé. */
  /** Documentation interactive du catalogue (UX-E18-F04) : développement local seulement, sans jeton ; jamais en production. */
  readonly swagger?: boolean
  readonly personnes?: { readonly annuaire: AnnuairePersonnes; readonly nomClient?: string | undefined; readonly journalTechnique?: Journal | undefined }
}

/** Routes sans jeton : sonde de santé du conteneur uniquement. */
const ROUTES_PUBLIQUES: ReadonlySet<string> = new Set(['/sante'])
export { COMMANDES_SANS_ROLE, routeSansRole } from './routes-sans-role.ts'

const AUCUNE_IDENTITE: Identite = { utilisateur: () => undefined }

export { limiteStricte } from './limite.ts'

/** Motif de la route (`/objets/:id`), jamais l'URL réelle : `inconnue` hors route déclarée. */
const corpsPlafondDepasse = (url: string) => {
  if (url.startsWith('/commandes/importerDocuments') || url.startsWith('/commandes/extraireDepuisDocuments') || url.startsWith('/commandes/deposerFichierChat') || url.startsWith('/commandes/importerTranscription')) return { code: 'import_refuse', raison: 'taille' }
  if (url.startsWith('/commandes/analyserJeuDonnees') || url.startsWith('/commandes/chargerJeuDonnees')) return { code: 'chargement_refuse', raison: 'trop_gros' }
  if (url.startsWith('/chat/messages')) return { code: 'validation', chemin: 'texte', detail: 'trop_long' }
  if (url.startsWith('/commandes/qualifierDepuisEdb')) return { code: 'validation', chemin: 'documents', detail: 'documents_trop_longs' }
  return { code: 'piece_jointe_refusee', raison: 'taille' }
}

const niveauDeStatut = (statut: number): 'erreur' | 'avertissement' | 'info' => {
  if (statut >= 500) return 'erreur'
  if (statut >= 400) return 'avertissement'
  return 'info'
}

const routeDe = (req: FastifyRequest): string => req.routeOptions.url ?? 'inconnue'

const jetonBearer = (req: FastifyRequest): string | undefined => {
  const m = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(req.headers.authorization ?? '')
  return m?.[1]
}

/** Journal des refus d'accès : une ligne JSON par refus, sans donnée sensible (voir `RefusAcces`). */
export const journalAccesJson = (ecrire: (ligne: string) => void = (l) => console.warn(l)): JournalAcces => ({
  refus: (refus) => ecrire(JSON.stringify(assainirChampsJournal({ evenement: 'acces_refuse', ...refus }))),
})

/** Refus d'accès sur le journal structuré (mêmes champs, assainis par le journal). */
export const journalAccesStructure = (journal: Journal): JournalAcces => ({
  refus: (refus) => journal.ecrire('avertissement', 'acces_refuse', { ...refus }),
})

const compteurEchecs = (max: number, fenetreMs: number) => {
  const parIp = new Map<string, { n: number; fin: number }>()
  return {
    bloque: (ip: string): boolean => {
      const e = parIp.get(ip)
      return e !== undefined && e.fin > Date.now() && e.n >= max
    },
    /** Compte un échec ; vrai si la limite est atteinte. */
    depasse: (ip: string): boolean => {
      const maintenant = Date.now()
      const e = parIp.get(ip)
      const courant = e !== undefined && e.fin > maintenant ? e : { n: 0, fin: maintenant + fenetreMs }
      courant.n += 1
      parIp.set(ip, courant)
      if (parIp.size > 10_000) for (const [k, v] of parIp) if (v.fin <= maintenant) parIp.delete(k)
      return courant.n > max
    },
  }
}

export const creerServeur = async (options: OptionsServeur = {}): Promise<FastifyInstance> => {
  // Pas de logs de requêtes : ils porteraient les en-têtes (jeton) en cas de mise au point.
  const serveur = Fastify({ logger: false, bodyLimit: 1_048_576 })
  // Catalogue d'API (UX-E18-F02) : on note les routes que Fastify enregistre pour vérifier qu'aucune n'échappe au catalogue.
  serveur.addHook('onRoute', (r) => { for (const m of [r.method].flat()) { if (!estRouteSwagger(r.url)) noterRouteFastify(serveur, m, r.url) } })

  // Les refus d'authentification sont comptés par IP, avant toute vérification coûteuse : sinon des jetons forgés
  // (hors limite par utilisateur) pourraient saturer le CPU et l'IdP.
  const echecs = compteurEchecs(options.debit?.max ?? 300, options.debit?.fenetreMs ?? 60_000)
  serveur.decorateRequest('identite', undefined as unknown as Identite)
  serveur.addHook('onRequest', async (req, reponse) => {
    req.identite = AUCUNE_IDENTITE
    const chemin = req.url.split('?')[0] ?? ''
    if (ROUTES_PUBLIQUES.has(chemin) || (options.swagger === true && estRouteSwagger(chemin))) return
    if (echecs.bloque(req.ip)) return reponse.code(429).send({ erreur: 'trop_de_requetes' })
    const jeton = jetonBearer(req)
    let utilisateur: Utilisateur | undefined
    try {
      utilisateur = jeton === undefined || options.authentifier === undefined ? undefined : await options.authentifier(jeton)
    } catch (e) {
      // UX-E15-F08 : jeton valide, adresse hors des domaines du client. Code neutre, jamais l'adresse ; ce n'est pas un échec de jeton (pas de compte par IP).
      if (e instanceof ErreurDomaineNonAutorise) return reponse.code(403).send({ erreur: 'domaine_non_autorise' })
      throw e
    }
    if (utilisateur === undefined) {
      if (echecs.depasse(req.ip)) return reponse.code(429).send({ erreur: 'trop_de_requetes' })
      return reponse.code(401).header('www-authenticate', 'Bearer').send({ erreur: 'non_authentifie' })
    }
    // Jeton valide mais aucun rôle Cadre (personne du tenant sans rôle d'application) : rien n'est lisible, sauf l'idéation (UX-E17) ; ailleurs le front affiche « accès refusé ».
    if (utilisateur.roles.length === 0 && !routeSansRole(chemin)) return reponse.code(403).send({ erreur: 'aucun_role' })
    req.identite = { utilisateur: () => utilisateur }
  })

  // Chargement d'un jeu de données (UX-E19) : tant que le référentiel est remplacé, toute route autre que `GET /moi` rend 503. Posé après l'authentification
  // (un appelant non authentifié reçoit son 401) ; les écritures en file sur le verrou ne s'exécutent donc pas sur un référentiel qu'elles n'ont pas lu.
  serveur.addHook('onRequest', async (req, reponse) => {
    const chemin = req.url.split('?')[0] ?? ''
    if (ROUTES_PUBLIQUES.has(chemin) || (options.swagger === true && estRouteSwagger(chemin)) || (req.method === 'GET' && chemin === '/moi')) return
    if (chargementEnCours()) return reponse.code(503).send({ erreur: { code: 'referentiel_en_chargement' } })
  })

  // Aucun message d'exception ne sort : ni chemin disque, ni détail technique. Les erreurs connues de Fastify
  // gardent le format `{ erreur: { code } }` des autres réponses.
  serveur.setErrorHandler((erreur, req, reponse) => {
    const code = (erreur as { code?: string }).code
    // Limitation de débit : le plugin signale un 429 que l'on conserve.
    if ((erreur as { statusCode?: number }).statusCode === 429) return reponse.code(429).send({ erreur: 'trop_de_requetes' })
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      // Même corps de réponse que le plafond du use case, selon la route : pièce jointe ou classeur d'import.
      return reponse.code(413).send({ erreur: corpsPlafondDepasse(req.url) })
    }
    if (code?.startsWith('FST_ERR_CTP_') === true) {
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'corps', detail: 'corps_invalide' } })
    }
    // Jamais le message de l'exception : seulement son code technique (`ECONNRESET`…) ou son nom.
    let technique = 'inconnue'
    if (typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code)) technique = code
    else if (erreur instanceof Error && /^[A-Za-z]{1,64}$/.test(erreur.name)) technique = erreur.name
    options.telemetrie?.journal.ecrire('erreur', 'erreur_serveur', { route: routeDe(req), cause: technique })
    return reponse.code(500).send({ erreur: { code: 'erreur_interne' } })
  })

  // Route inconnue : même format neutre que le reste de l'API, sans le message brut de Fastify (qui nommerait le framework et la route).
  serveur.setNotFoundHandler((_req, reponse) => reponse.code(404).send({ erreur: 'introuvable' }))

  const telemetrie = options.telemetrie
  if (telemetrie !== undefined) {
    // Une mesure par requête (hors sonde de santé) : route normalisée (`/objets/:id`), statut, durée. Une erreur serveur laisse en plus une erreur de code neutre.
    serveur.addHook('onResponse', async (req, reponse) => {
      const chemin = req.url.split('?')[0] ?? ''
      const methode = METHODES_HTTP.find((m) => m === req.method)
      if (ROUTES_PUBLIQUES.has(chemin) || methode === undefined) return
      const route = routeDe(req)
      const dureeMs = Math.max(0, reponse.elapsedTime)
      const instant = telemetrie.horloge.maintenant()
      try {
        telemetrie.mesures.enregistrer({ type: 'requete', instant, methode, route, statut: reponse.statusCode, dureeMs })
        if (reponse.statusCode >= 500) telemetrie.mesures.enregistrer({ type: 'erreur', instant, source: 'requete', code: `http_${String(reponse.statusCode)}`, route })
        telemetrie.journal.ecrire(niveauDeStatut(reponse.statusCode), 'requete', { methode, route, statut: reponse.statusCode, dureeMs: Math.round(dureeMs) })
      } catch {
        // Observer ne doit jamais faire échouer une réponse.
      }
    })
  }

  // CORS fermé : aucun plugin CORS, donc aucun `Access-Control-*`. L'API n'est jointe que par le BFF.
  serveur.addHook('onSend', async (_req, reponse, charge) => {
    reponse.headers({
      ...(options.swagger === true && estRouteSwagger(_req.url.split('?')[0] ?? '') ? {} : { 'content-security-policy': "default-src 'none'; frame-ancestors 'none'" }),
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

  decrire(serveur, { methode: 'GET', chemin: '/sante', nature: 'lecture' })
  serveur.get('/sante', async () => ({ statut: 'ok' as const }))
  /** Identité et rôles de l'appelant, pour que le front masque ce qui ne lui est pas permis (le contrôle reste dans les use cases). */
  decrire(serveur, { methode: 'GET', chemin: '/moi', nature: 'lecture' })
  serveur.get('/moi', async (req) => {
    const u = req.identite.utilisateur()
    return { id: u?.id ?? null, roles: u?.roles ?? [] }
  })
  if (options.application !== undefined) enregistrerRoutes(serveur, options.application)
  if (options.application !== undefined) enregistrerRoutesPersonnes(serveur, { journal: options.application.journal, horloge: options.application.horloge, annuaire: options.personnes?.annuaire ?? new AnnuairePersonnesAucun(), nomClient: options.personnes?.nomClient, journalTechnique: options.personnes?.journalTechnique })
  if (options.swagger === true) enregistrerSwagger(serveur)
  return serveur
}
