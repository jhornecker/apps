import { CodeParametre } from '@cadre/domaine'
import { z } from 'zod'
// Les schémas de sortie du vrai serveur : le garde-fou contre l'écart entre la maquette et l'API.
import { SortiePortefeuilles } from '../../api/src/sorties.ts'
import { INSTANCES, ORIGINES, PORTEFEUILLES_INITIAUX, UTILISATEUR_MAQUETTE, type PortefeuilleMaquette } from './donnees.ts'

type Options = { method?: string; body?: unknown; headers?: Record<string, string> }

/** Erreur au format de `$fetch` : le front lit `statusCode` et `data.erreur`. */
const erreurHttp = (statusCode: number, erreur: Record<string, unknown>): Error =>
  Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })

/** Réponse validée par le schéma partagé : une réponse hors contrat échoue bruyamment, jamais en silence. */
const valider = <T>(schema: z.ZodType<T>, valeur: unknown): T => {
  const r = schema.safeParse(valeur)
  if (!r.success) throw new Error(`maquette_hors_contrat: ${r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
  return r.data
}

/** Faux serveur du navigateur : mêmes chemins que le BFF et l'API, état en mémoire. */
export const creerFauxServeur = () => {
  let portefeuilles: PortefeuilleMaquette[] = PORTEFEUILLES_INITIAUX.map((p) => ({ ...p }))
  const lien = (instance: string | null) => (instance !== null && INSTANCES[instance] !== undefined ? { id: instance, titre: INSTANCES[instance] } : null)

  const lirePortefeuilles = () =>
    valider(SortiePortefeuilles, {
      origines: [...ORIGINES], portefeuilles: portefeuilles.map((p) => ({ ...p, instanceLien: lien(p.instance) })),
      unitePlanification: 'trimestre', horizonMois: 24, erreur: null, source: 'fichier',
    })

  const sortieCommande = z.object({ code: z.string(), libelle: z.string(), proprietaire: z.string().nullable(), instance: z.string().nullable(), plafondP1: z.number().nullable() })

  /** Même schéma d'entrée que les routes `creerPortefeuille` et `modifierPortefeuille` du vrai serveur ; le test de concordance le garde. */
  const nul = <T extends z.ZodType>(x: T) => x.nullable().optional()
  const entree = z.strictObject({ code: CodeParametre, libelle: z.string().max(120), proprietaire: nul(z.string().max(120)), instance: nul(z.string().max(40)), plafondP1: nul(z.number().int().min(0)) })

  /** Validation commune à la création et à la modification : le premier écart, au format du vrai serveur (chemin et message du schéma). */
  const lireCorps = (corps: unknown): PortefeuilleMaquette => {
    const lu = entree.safeParse(corps)
    if (!lu.success) {
      const p = lu.error.issues[0]
      throw erreurHttp(400, { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' })
    }
    return { code: lu.data.code, libelle: lu.data.libelle, proprietaire: lu.data.proprietaire ?? null, instance: lu.data.instance ?? null, plafondP1: lu.data.plafondP1 ?? null }
  }

  const creerPortefeuille = (corps: unknown) => {
    const cree = lireCorps(corps)
    if (portefeuilles.some((x) => x.code === cree.code)) throw erreurHttp(400, { code: 'validation', chemin: 'code', detail: 'code_en_double' })
    portefeuilles = [...portefeuilles, cree]
    return valider(sortieCommande, cree)
  }

  /** Modification d'un portefeuille existant (le code est son identité) : miroir de la commande du vrai serveur. */
  const modifierPortefeuille = (corps: unknown) => {
    const modifie = lireCorps(corps)
    if (!portefeuilles.some((x) => x.code === modifie.code)) throw erreurHttp(404, { code: 'objet_introuvable', id: modifie.code })
    portefeuilles = portefeuilles.map((x) => (x.code === modifie.code ? modifie : x))
    return valider(sortieCommande, modifie)
  }

  /** Table des routes simulées : l'unique source du dispatch et de la liste `ROUTES_SIMULEES` que le test de concordance exige couverte. */
  const routes: Record<string, (corps: unknown) => unknown> = {
    'GET /auth/session': () => ({ connecte: true, csrf: 'maquette', utilisateur: { nom: UTILISATEUR_MAQUETTE.nom } }),
    'POST /auth/deconnexion': () => ({ redirection: '/' }),
    'GET /api/moi': () => ({ roles: UTILISATEUR_MAQUETTE.roles }),
    'GET /api/extensions': () => ({ actives: [] }),
    'GET /api/chat/etat': () => ({ actif: false, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }),
    'GET /api/portefeuilles': () => lirePortefeuilles(),
    'POST /api/commandes/creerPortefeuille': (corps) => creerPortefeuille(corps),
    'POST /api/commandes/modifierPortefeuille': (corps) => modifierPortefeuille(corps),
  }

  /** Équivalent de `$fetch` : les chemins `/auth/*` sont ceux du BFF, `/api/*` ceux de l'API. */
  const fetcher = async <T>(url: string, options: Options = {}): Promise<T> => {
    const methode = (options.method ?? 'GET').toUpperCase()
    const chemin = url.split('?')[0] ?? url
    await Promise.resolve()
    const route = routes[`${methode} ${chemin}`]
    if (route !== undefined) return route(options.body) as T
    throw erreurHttp(404, { code: 'maquette_non_disponible' })
  }

  /** Flux (SSE) : l'assistant n'existe pas en maquette. */
  const brut = async (): Promise<Response> => new Response(JSON.stringify({ erreur: { code: 'non_configure' } }), { status: 503, headers: { 'content-type': 'application/json' } })

  const reinitialiser = (): void => {
    portefeuilles = PORTEFEUILLES_INITIAUX.map((p) => ({ ...p }))
  }
  return { fetcher, brut, reinitialiser, routes: Object.keys(routes) }
}
