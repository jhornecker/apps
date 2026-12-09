import { autoriser, type DepsSecurite } from '@cadre/application'
import { Portefeuille, ROLES, type Role } from '@cadre/domaine'
import { z } from 'zod'
import { composer } from './composition.ts'
import { NOMS_PAR_ROLE, UTILISATEURS_MAQUETTE } from './donnees.ts'
import { installerTampon } from './tampon.ts'

installerTampon()

type Options = { method?: string; body?: unknown; headers?: Record<string, string> }

/** Erreur au format de `$fetch` : le front lit `statusCode` et `data.erreur`. */
const erreurHttp = (statusCode: number, erreur: unknown): Error =>
  Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })

const sortieCommande = z.object({ code: z.string(), libelle: z.string(), proprietaire: z.string().nullable(), instance: z.string().nullable(), plafondP1: z.number().nullable() })
const sortiePortefeuille = Portefeuille.pick({ code: true, libelle: true, proprietaire: true, instance: true, plafondP1: true })

/**
 * Commandes dont le travail repose sur un adaptateur absent du navigateur (classeur xlsx, rendu pptx, source endoflife.date) : elles répondent
 * « non disponible en maquette » au lieu d'inventer un résultat.
 */
const NON_SIMULEES: ReadonlySet<string> = new Set([
  'exporterNotationParc', 'previsualiserImportNotation', 'appliquerImportNotation', 'telechargerSchemaEvaluation', 'synchroniserTechnologies', 'exporterReferentiel',
])

/**
 * Faux serveur du navigateur : les chemins du BFF (`/auth/*`) et de l'API (`/api/*`). L'API est le vrai code de `@cadre/api` (routes, entrées strictes,
 * sorties validées) et de `@cadre/application` (use cases, rôles, règles), sur les adaptateurs en mémoire du jeu fictif ; l'état vit dans le navigateur.
 */
export const creerFauxServeur = (roleInitial: Role = 'architecte') => {
  let etat = composer()
  let role: Role = roleInitial
  const utilisateur = () => ({ id: UTILISATEURS_MAQUETTE[role], roles: [role] as const })
  const securite = async (): Promise<DepsSecurite> => ({ identite: { utilisateur }, journal: (await etat).deps.journal })

  /** Modification d'un portefeuille existant (le code est son identité) : commande que le vrai serveur n'a pas encore ; mêmes droits que la création. */
  const modifierPortefeuille = async (corps: unknown) => {
    const acces = autoriser(await securite(), 'creerPortefeuille')
    if (!acces.ok) throw erreurHttp(403, acces.erreur)
    const p = sortiePortefeuille.safeParse(corps)
    if (!p.success) throw erreurHttp(400, { code: 'validation', chemin: p.error.issues[0]?.path.join('.') ?? '', detail: 'valeur_invalide' })
    const { portefeuilles } = await etat
    const courant = (await portefeuilles.lire()).parametrage
    if (!courant.portefeuilles.some((x) => x.code === p.data.code)) throw erreurHttp(404, { code: 'objet_introuvable' })
    portefeuilles.definir({ ...courant, portefeuilles: courant.portefeuilles.map((x) => (x.code === p.data.code ? { ...x, ...p.data } : x)) })
    return sortieCommande.parse(p.data)
  }

  /** Équivalent de `$fetch` : les chemins `/auth/*` sont ceux du BFF, `/api/*` ceux de l'API. */
  const fetcher = async <T>(url: string, options: Options = {}): Promise<T> => {
    const methode = (options.method ?? 'GET').toUpperCase()
    const chemin = url.split('?')[0] ?? url
    await Promise.resolve()
    if (chemin === '/auth/session') return { connecte: true, csrf: 'maquette', utilisateur: { nom: NOMS_PAR_ROLE[role] } } as T
    if (chemin === '/auth/deconnexion') return { redirection: '/' } as T
    if (chemin === '/api/moi') return { roles: [role] } as T
    if (chemin === '/api/chat/etat') return { actif: false, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } } as T
    if (chemin === '/api/commandes/modifierPortefeuille' && methode === 'POST') return (await modifierPortefeuille(options.body)) as T
    if (!chemin.startsWith('/api/')) throw erreurHttp(404, { code: 'maquette_non_disponible' })
    if (methode === 'POST' && NON_SIMULEES.has(chemin.slice('/api/commandes/'.length))) throw erreurHttp(404, { code: 'maquette_non_disponible' })
    const { routeur } = await etat
    try {
      const r = await routeur.appeler(methode, url.slice('/api'.length), options.body === undefined ? undefined : JSON.parse(JSON.stringify(options.body)), { utilisateur }, options.headers)
      if (r === undefined) throw erreurHttp(404, { code: 'maquette_non_disponible' })
      if (r.statut >= 400) throw erreurHttp(r.statut, (r.corps as { erreur?: unknown } | undefined)?.erreur ?? r.corps)
      return (r.corps === undefined ? undefined : JSON.parse(JSON.stringify(r.corps))) as T
    } catch (e) {
      if ((e as { statusCode?: number }).statusCode !== undefined) throw e
      // Une écriture dont un adaptateur (fichiers, rendu, IA, source externe) n'existe pas dans le navigateur : annoncée comme non disponible, jamais inventée.
      console.warn('maquette_non_disponible', url, e)
      throw erreurHttp(404, { code: 'maquette_non_disponible' })
    }
  }

  /**
   * Réponses brutes : le téléchargement d'une pièce jointe (octets du faux serveur) ; les flux (SSE) de l'assistant n'existent pas en maquette.
   */
  const brut = async (url: string, init?: { method?: string }): Promise<Response> => {
    if ((init?.method ?? 'GET').toUpperCase() === 'GET' && url.startsWith('/api/objets/')) {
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
    role = 'architecte'
  }
  const definirRole = (r: string): void => {
    if ((ROLES as readonly string[]).includes(r)) role = r as Role
  }
  const roleCourant = (): Role => role
  return { fetcher, brut, reinitialiser, definirRole, roleCourant }
}
