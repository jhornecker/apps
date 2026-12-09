import { Portefeuille } from '@cadre/domaine'
import { z } from 'zod'
// Les schémas de sortie du vrai serveur : le garde-fou contre l'écart entre la maquette et l'API.
import { SortiePortefeuilles } from '../../api/src/sorties.ts'
import { INSTANCES, ORIGINES, PORTEFEUILLES_INITIAUX, UTILISATEUR_MAQUETTE, type PortefeuilleMaquette } from './donnees.ts'

type Options = { method?: string; body?: unknown; headers?: Record<string, string> }

/** Erreur au format de `$fetch` : le front lit `statusCode` et `data.erreur`. */
const erreurHttp = (statusCode: number, erreur: Record<string, unknown>): Error =>
  Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })

const sortiePortefeuille = Portefeuille.pick({ code: true, libelle: true, proprietaire: true, instance: true, plafondP1: true })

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

  /** Validation commune à la création et à la modification (mêmes règles que le vrai serveur : code neutre, libellé borné, plafond entier). */
  const lireCorps = (corps: unknown): PortefeuilleMaquette => {
    const lu = z.object({ code: z.string(), libelle: z.string() }).loose().safeParse(corps)
    const p = sortiePortefeuille.safeParse(corps)
    if (!lu.success || !p.success) throw erreurHttp(400, { code: 'validation', chemin: lu.success ? (p.success ? '' : p.error.issues[0]?.path.join('.') ?? '') : 'code', detail: 'valeur_invalide' })
    return { code: p.data.code, libelle: p.data.libelle, proprietaire: p.data.proprietaire, instance: p.data.instance, plafondP1: p.data.plafondP1 }
  }

  const creerPortefeuille = (corps: unknown) => {
    const cree = lireCorps(corps)
    if (portefeuilles.some((x) => x.code === cree.code)) throw erreurHttp(400, { code: 'validation', chemin: 'code', detail: 'code_en_double' })
    portefeuilles = [...portefeuilles, cree]
    return valider(sortieCommande, cree)
  }

  /** Modification d'un portefeuille existant (le code est son identité) : commande que le vrai serveur n'a pas encore. */
  const modifierPortefeuille = (corps: unknown) => {
    const modifie = lireCorps(corps)
    if (!portefeuilles.some((x) => x.code === modifie.code)) throw erreurHttp(404, { code: 'objet_introuvable' })
    portefeuilles = portefeuilles.map((x) => (x.code === modifie.code ? modifie : x))
    return valider(sortieCommande, modifie)
  }

  /** Équivalent de `$fetch` : les chemins `/auth/*` sont ceux du BFF, `/api/*` ceux de l'API. */
  const fetcher = async <T>(url: string, options: Options = {}): Promise<T> => {
    const methode = (options.method ?? 'GET').toUpperCase()
    const chemin = url.split('?')[0] ?? url
    await Promise.resolve()
    if (chemin === '/auth/session') return { connecte: true, csrf: 'maquette', utilisateur: { nom: UTILISATEUR_MAQUETTE.nom } } as T
    if (chemin === '/auth/deconnexion') return { redirection: '/' } as T
    if (chemin === '/api/moi') return { roles: UTILISATEUR_MAQUETTE.roles } as T
    if (chemin === '/api/extensions') return { actives: [] } as T
    if (chemin === '/api/chat/etat') return { actif: false, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } } as T
    if (chemin === '/api/portefeuilles' && methode === 'GET') return lirePortefeuilles() as T
    if (chemin === '/api/commandes/creerPortefeuille' && methode === 'POST') return creerPortefeuille(options.body) as T
    if (chemin === '/api/commandes/modifierPortefeuille' && methode === 'POST') return modifierPortefeuille(options.body) as T
    throw erreurHttp(404, { code: 'maquette_non_disponible' })
  }

  /** Flux (SSE) : l'assistant n'existe pas en maquette. */
  const brut = async (): Promise<Response> => new Response(JSON.stringify({ erreur: { code: 'non_configure' } }), { status: 503, headers: { 'content-type': 'application/json' } })

  const reinitialiser = (): void => {
    portefeuilles = PORTEFEUILLES_INITIAUX.map((p) => ({ ...p }))
  }
  return { fetcher, brut, reinitialiser }
}
