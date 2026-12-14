import type { enregistrerRoutes } from '../../api/src/routes.ts'
// Charge l'ajout de `identite` à `FastifyRequest` (déclaré par le serveur) pour que les routes du vrai back se typent ici.
import type {} from '../../api/src/serveur.ts'
import { traduireAncienChemin } from '../../api/src/anciens-chemins.ts'
import { CHEMINS, requeteDeCommande } from '../../api/src/chemins.ts'

type FastifyInstance = Parameters<typeof enregistrerRoutes>[0]

/**
 * Faux Fastify du navigateur : reçoit les routes que `@cadre/api` enregistre (les mêmes entrées strictes, les mêmes sorties validées, les mêmes
 * use cases) et les rejoue à la demande, sans réseau. Seules les méthodes que les routes appellent existent.
 */
type Reponse = { statut: number; corps: unknown; entetes: Record<string, string> }
type Requete = { body: unknown; query: Record<string, string>; params: Record<string, string>; identite: unknown; url: string; ip: string; headers: Record<string, string> }
type Gestionnaire = (req: Requete, reponse: ReponseFastify) => unknown
type ReponseFastify = {
  statusCode: number
  request: { url: string }
  code: (n: number) => ReponseFastify
  header: (k: string, v: string) => ReponseFastify
  send: (corps?: unknown) => ReponseFastify
}
type Route = { methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; motif: RegExp; cles: string[]; gabarit: string; gestionnaire: Gestionnaire }

export const creerRouteur = () => {
  const routes: Route[] = []
  const ajouter = (methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE') => (gabarit: string, a: unknown, b?: unknown): void => {
    const gestionnaire = (typeof a === 'function' ? a : b) as Gestionnaire
    const cles: string[] = []
    const motif = new RegExp(`^${gabarit.replaceAll(/:([A-Za-z]+)/g, (_m, c: string) => { cles.push(c); return '([^/]+)' })}$`)
    routes.push({ methode, motif, cles, gabarit, gestionnaire })
  }
  const route = (o: { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; url: string; handler: unknown }): void => ajouter(o.method)(o.url, o.handler)
  const faux = { route, get: ajouter('GET'), post: ajouter('POST'), put: ajouter('PUT'), patch: ajouter('PATCH'), delete: ajouter('DELETE') } as unknown as FastifyInstance

  /** Une route statique l'emporte sur une route paramétrée (comme Fastify). */
  const trouver = (methode: string, chemin: string): { route: Route; params: Record<string, string> } | undefined => {
    const candidats = routes
      .filter((r) => r.methode === methode && r.motif.test(chemin))
      .sort((x, y) => x.cles.length - y.cles.length)
    const route = candidats[0]
    if (route === undefined) return undefined
    const m = route.motif.exec(chemin)
    const params: Record<string, string> = {}
    route.cles.forEach((c, i) => { params[c] = decodeURIComponent(m?.[i + 1] ?? '') })
    return { route, params }
  }

  const appeler = async (methode: string, urlAppelee: string, corpsAppele: unknown, identite: unknown, entetes: Record<string, string> = {}): Promise<Reponse | undefined> => {
    // Les scénarios appellent une commande par son nom (`POST /commandes/<nom>`) : elle part sur son chemin par ressource ; seules les commandes de fichiers gardent `/commandes/`.
    const nomCommande = methode === 'POST' && urlAppelee.startsWith('/commandes/') ? urlAppelee.slice('/commandes/'.length) : ''
    const requeteCommande = nomCommande in CHEMINS ? requeteDeCommande(nomCommande, corpsAppele) : undefined
    const methodeEffective = requeteCommande?.methode ?? methode
    // Les scénarios et tests peuvent écrire une lecture à l'ancien nom (`/objets/…`) : elle part sur le chemin anglais.
    const url = requeteCommande?.url ?? traduireAncienChemin(urlAppelee)
    const corps = requeteCommande === undefined ? corpsAppele : requeteCommande.corps
    const [chemin = '', requete = ''] = url.split('?')
    const trouve = trouver(methodeEffective, chemin)
    if (trouve === undefined) return undefined
    const query = Object.fromEntries(new URLSearchParams(requete))
    const rep: Reponse = { statut: 200, corps: undefined, entetes: {} }
    const reponse: ReponseFastify = {
      statusCode: 200,
      request: { url },
      code(n) { rep.statut = n; reponse.statusCode = n; return reponse },
      header(k, v) { rep.entetes[k] = v; return reponse },
      send(c) { rep.corps = c; return reponse },
    }
    await trouve.route.gestionnaire({ body: corps, query, params: trouve.params, identite, url, ip: '127.0.0.1', headers: entetes }, reponse)
    return rep
  }
  /** Les routes enregistrées, au format `METHODE /gabarit` (par exemple `GET /objets/:id`). */
  const liste = (): string[] => routes.map((r) => `${r.methode} ${r.gabarit}`)
  return { serveur: faux, appeler, liste }
}
