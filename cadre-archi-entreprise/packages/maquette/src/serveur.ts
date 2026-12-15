import { traduireAncienChemin } from '../../api/src/anciens-chemins.ts'
import { ROLES, type Role } from '@cadre/domaine'
import { routeSansRole } from '../../api/src/routes-sans-role.ts'
import { AdaptateurAbsent, composer } from './composition.ts'
import { NOMS_PAR_ROLE, PERSONNES_MAQUETTE, UTILISATEURS_MAQUETTE } from './donnees.ts'
import { installerTampon } from './tampon.ts'
import { creerChatSimule } from './chat-simule.ts'

installerTampon()

type Options = { method?: string; body?: unknown; headers?: Record<string, string> }

/** Erreur au format de `$fetch` : le front lit `statusCode` et `data.erreur`. */
const erreurHttp = (statusCode: number, erreur: unknown): Error =>
  Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })

/**
 * Écritures dont l'adaptateur est facultatif dans les use cases (synchronisation endoflife.date, transcriptions) : sans lui, le vrai use case répond
 * lui-même « indisponible » au lieu de lever, après avoir contrôlé le rôle et l'entrée. Seule cette réponse, reconnue par commande, est annoncée « non disponible en maquette » ;
 * une autre réponse (403, 400 de validation...) passe telle quelle. Les autres écritures sans adaptateur passent par `AdaptateurAbsent` (composition).
 */
const REPONSES_PORT_ABSENT: Readonly<Record<string, (erreur: { code?: string; raison?: string; detail?: string }) => boolean>> = {
  synchroniserTechnologies: (e) => e.code === 'validation' && e.detail === 'desactive',
  importerTranscription: (e) => e.code === 'transcription_indisponible',
}

type ReponseRouteur = { readonly statut: number; readonly corps?: unknown } | undefined

/** Corps (copie JSON) d'une réponse du faux serveur ; un statut d'erreur devient une erreur HTTP, un port absent « non disponible ». */
const corpsOuErreur = (r: ReponseRouteur, methode: string, chemin: string): unknown => {
  if (r === undefined) throw erreurHttp(404, { code: 'maquette_non_disponible' })
  if (r.statut >= 400) {
    const erreur = (r.corps as { erreur?: { code?: string; raison?: string; detail?: string } } | undefined)?.erreur
    const nom = chemin === '/api/technologies/synchronize' ? 'synchroniserTechnologies' : methode === 'POST' && chemin.startsWith('/api/commandes/') ? chemin.slice('/api/commandes/'.length) : ''
    if (erreur !== undefined && REPONSES_PORT_ABSENT[nom]?.(erreur) === true) throw erreurHttp(404, { code: 'maquette_non_disponible' })
    throw erreurHttp(r.statut, (r.corps as { erreur?: unknown } | undefined)?.erreur ?? r.corps)
  }
  return r.corps === undefined ? undefined : JSON.parse(JSON.stringify(r.corps))
}

/** Erreur à lever pour une panne du faux serveur : une erreur HTTP déjà formée passe telle quelle. */
const erreurInterne = (e: unknown, url: string): unknown => {
  if ((e as { statusCode?: number }).statusCode !== undefined) return e
  // Seul un adaptateur délibérément absent du navigateur (liste explicite de la composition) est annoncé « non disponible » ; toute autre panne reste visible.
  if (e instanceof AdaptateurAbsent) return erreurHttp(404, { code: 'maquette_non_disponible' })
  console.error('maquette_erreur_interne', url, e)
  return erreurHttp(500, { code: 'maquette_erreur_interne', detail: e instanceof Error ? e.message : String(e) })
}

/**
 * Faux serveur du navigateur : les chemins du BFF (`/auth/*`) et de l'API (`/api/*`). L'API est le vrai code de `@cadre/api` (routes, entrées strictes,
 * sorties validées) et de `@cadre/application` (use cases, rôles, règles), sur les adaptateurs en mémoire du jeu fictif ; l'état vit dans le navigateur.
 */
export const creerFauxServeur = (roleInitial: Role = 'architecte', personneInitiale?: string) => {
  let etat = composer()
  let chat = creerChatSimule(() => new Date().toISOString())
  let personne = PERSONNES_MAQUETTE.find((p) => p.id === personneInitiale && (p.role === null || p.role === roleInitial))?.id ?? UTILISATEURS_MAQUETTE[roleInitial]
  /** Rôle de la personne ; `null` pour une personne connectée sans rôle (elle n'a que l'idéation). */
  const roleDe = (id: string): Role | null => {
    const p = PERSONNES_MAQUETTE.find((x) => x.id === id)
    return p === undefined ? 'architecte' : p.role
  }
  const rolesDe = (id: string): Role[] => {
    const r = roleDe(id)
    return r === null ? [] : [r]
  }
  const nomDe = (id: string): string => {
    const p = PERSONNES_MAQUETTE.find((x) => x.id === id)
    const r = roleDe(id)
    return p?.nom ?? (r === null ? id : NOMS_PAR_ROLE[r])
  }
  const utilisateur = () => ({ id: personne, roles: rolesDe(personne) })
  /**
   * Routes que le vrai serveur de l'API ne porte pas (BFF du front : session, déconnexion) ou que la maquette court-circuite (identité, assistant absent).
   * Toutes les autres routes `/api/*` sont celles de `@cadre/api`, enregistrées telles quelles : le test de concordance valide celles-ci contre le vrai serveur.
   */
  const manuelles: Record<string, (options: Options, url: string) => unknown> = {
    'GET /auth/session': () => ({ connecte: true, csrf: 'maquette', utilisateur: { nom: nomDe(personne) } }),
    'POST /auth/deconnexion': () => ({ redirection: '/' }),
    'GET /api/me': () => ({ id: personne, roles: rolesDe(personne) }),
  }
  /** Toutes les routes servies : les routes manuelles, puis celles du vrai serveur. */
  const routes = async (): Promise<{ manuelles: string[]; reelles: string[] }> => ({
    manuelles: Object.keys(manuelles),
    reelles: (await etat).routeur.liste().map((r) => r.replace(' /', ' /api/')),
  })

  /** Équivalent de `$fetch` : les chemins `/auth/*` sont ceux du BFF, `/api/*` ceux de l'API. */
  const fetcher = async <T>(urlDemandee: string, options: Options = {}): Promise<T> => {
    const methode = (options.method ?? 'GET').toUpperCase()
    // Un appel écrit à l'ancien nom (`/api/objets/…`, tests et scénarios) part sur le chemin anglais de la route.
    const url = urlDemandee.startsWith('/api/') ? `/api${traduireAncienChemin(urlDemandee.slice('/api'.length))}` : urlDemandee
    const chemin = url.split('?')[0] ?? url
    await Promise.resolve()
    // Assistant simulé (exception signalée, voir `chat-simule.ts`) : conversation, dépôt et retrait de fichiers.
    const simulee = chat.appeler(methode, chemin, options.body === undefined ? undefined : JSON.parse(JSON.stringify(options.body)), personne, roleDe(personne))
    if (simulee !== undefined) return corpsOuErreur(simulee, methode, chemin) as T
    const manuelle = manuelles[`${methode} ${chemin}`]
    if (manuelle !== undefined) return (await manuelle(options, url)) as T
    if (!chemin.startsWith('/api/')) throw erreurHttp(404, { code: 'maquette_non_disponible' })
    // Même filtre que le hook de l'API : une personne connectée sans rôle n'atteint que les routes de l'idéation (403 `aucun_role` ailleurs).
    if (rolesDe(personne).length === 0 && !routeSansRole(methode, chemin.slice('/api'.length))) throw erreurHttp(403, 'aucun_role')
    const { routeur: routeurPrincipal, routeurImport } = await etat
    // Import d'une image ou d'une diapo (initiative ou application) : même route, même code, avec l'assistant et la lecture de diapositive simulés (`import-simule.ts`).
    const routeur = methode === 'POST' && /^\/api\/(?:initiatives|applications)\/[^/]+\/schemas\/[^/]+\/rebuild-from-file$/.test(chemin) ? routeurImport : routeurPrincipal
    try {
      const r = await routeur.appeler(methode, url.slice('/api'.length), options.body === undefined ? undefined : JSON.parse(JSON.stringify(options.body)), { utilisateur }, options.headers)
      return corpsOuErreur(r, methode, chemin) as T
    } catch (e) {
      throw erreurInterne(e, url)
    }
  }

  /**
   * Réponses brutes : le téléchargement d'une pièce jointe (octets du faux serveur) ; les flux (SSE) de l'assistant n'existent pas en maquette.
   */
  const brut = async (urlDemandee: string, init?: { method?: string }): Promise<Response> => {
    const url = urlDemandee.startsWith('/api/') ? `/api${traduireAncienChemin(urlDemandee.slice('/api'.length))}` : urlDemandee
    if ((init?.method ?? 'GET').toUpperCase() === 'GET' && (url.startsWith('/api/objects/') || url.startsWith('/api/ideas/'))) {
      const { routeur } = await etat
      const r = await routeur.appeler('GET', url.slice('/api'.length), undefined, { utilisateur })
      if (r !== undefined) {
        const corps = r.statut < 400 && r.corps instanceof Uint8Array ? (r.corps as Uint8Array<ArrayBuffer>) : JSON.stringify(r.corps)
        return new Response(corps, { status: r.statut, headers: r.entetes })
      }
    }
    return new Response(JSON.stringify({ erreur: { code: 'non_configure' } }), { status: 503, headers: { 'content-type': 'application/json' } })
  }

  /** Remet le jeu fictif d'origine et le rôle d'architecte. */
  const reinitialiser = (): void => {
    etat = composer()
    chat = creerChatSimule(() => new Date().toISOString())
    personne = UTILISATEURS_MAQUETTE.architecte
  }
  const definirRole = (r: string): void => {
    if ((ROLES as readonly string[]).includes(r)) personne = UTILISATEURS_MAQUETTE[r as Role]
  }
  /** Choisit une personne fictive (avec son rôle) ; un identifiant inconnu est ignoré. */
  const definirPersonne = (id: string): void => {
    if (PERSONNES_MAQUETTE.some((p) => p.id === id)) personne = id
  }
  const roleCourant = (): Role | null => roleDe(personne)
  const personneCourante = (): string => personne
  return { fetcher, brut, reinitialiser, definirRole, definirPersonne, roleCourant, personneCourante, routes }
}
