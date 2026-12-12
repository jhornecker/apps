import { err, ok, OrigineCompte, PersonneAnnuaire, RoleAnnuaire, type Result } from '@cadre/domaine'
import type { AnnuairePersonnes, ErreurAnnuaire } from '@cadre/application'
import { z } from 'zod'

/**
 * Adaptateur `hub` de l'annuaire des personnes (UX-E15-F07, LLD § 2.4 bis) : client HTTP de la route `/api/clients/<code>/personnes` du hub.
 * Le hub, seul détenteur de l'identité d'administration du CIAM, borne chaque appel au client que désigne le jeton. Le jeton part dans
 * `Authorization: Bearer` et nulle part ailleurs : jamais dans une URL, un message d'erreur ni une ligne de journal.
 */

export const DELAI_DEFAUT_MS = 10_000
/** Taille maximale d'une réponse : au-delà, elle est rejetée. */
export const TAILLE_MAX_REPONSE = 2 * 1024 * 1024

/** Réponse minimale lue du client HTTP. */
export type ReponseHub = { readonly status: number; text(): Promise<string> }
/** Client HTTP injectable (tests : aucun appel réseau). Redirections refusées, aucun cookie. */
export type FetchHub = (
  url: string,
  init: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; headers: Record<string, string>; body?: string; signal: AbortSignal; redirect: 'error'; credentials: 'omit' },
) => Promise<ReponseHub>

export type OptionsHub = {
  /** Racine du hub (`https://hub.exemple`) ; http seulement sur localhost ; jamais d'identifiants ni de chemin de requête. */
  readonly url: string
  readonly jeton: string
  /** Code du client : il compose l'URL ; le hub vérifie qu'il est celui du jeton. */
  readonly client: string
  /** Domaines de messagerie du client (`CADRE_DOMAINES_AUTORISES`), affichés en lecture seule et contrôlés avant l'appel. */
  readonly domaines: readonly string[]
  readonly delaiMs?: number
  /** Essai sur un poste : admet `http://host.docker.internal` (voir `urlHubValide`). */
  readonly httpDev?: boolean
  readonly fetch?: FetchHub
  /** Journal technique : un événement et des champs plats, jamais le jeton, jamais une adresse. */
  readonly journaliser?: (evenement: string, champs: Readonly<Record<string, string | number>>) => void
}

/** Hôte du poste de développement vu depuis un conteneur Docker Desktop : admis en http seulement avec `CADRE_HUB_HTTP_DEV=oui`. */
export const HOTE_DEV_DOCKER = 'host.docker.internal'

/**
 * Vrai si l'URL est acceptable : https, ou http sur localhost ; sans identifiants, requête ni fragment.
 * `httpDev` (essai sur un poste, `CADRE_HUB_HTTP_DEV=oui`) admet en plus `http://host.docker.internal` : le hub tourne sur le poste, la stack dans Docker.
 */
export const urlHubValide = (v: string, httpDev = false): boolean => {
  try {
    const u = new URL(v)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]' || (httpDev && u.hostname === HOTE_DEV_DOCKER)
    return (u.protocol === 'https:' || (local && u.protocol === 'http:')) && u.username === '' && u.password === '' && u.search === '' && u.hash === ''
  } catch {
    return false
  }
}

export const MOTIF_JETON = /^[A-Za-z0-9_-]{20,200}$/
export const MOTIF_CLIENT = /^[a-z0-9_-]{1,32}$/

const PersonneHub = z.object({
  id: z.string().min(1).max(200),
  nom: z.string().min(1).max(200),
  adresse: z.string().min(3).max(254),
  role: RoleAnnuaire.nullable(),
  // Le hub ne les sert pas encore tous : absents, la personne est lue comme un compte SSO sans connexion connue.
  origine: OrigineCompte.optional(),
  derniereConnexion: z.iso.datetime().nullable().optional(),
  invitationEnvoyeeLe: z.iso.datetime().nullable().optional(),
  direction: z.string().min(1).max(200).nullable().optional(),
})
const ListeHub = z.object({ personnes: z.array(PersonneHub).max(5000) })
const UneHub = z.object({ personne: PersonneHub })
const ErreurHub = z.object({ erreur: z.string().max(100) })

const versPersonne = (p: z.infer<typeof PersonneHub>): PersonneAnnuaire =>
  PersonneAnnuaire.parse({ id: p.id, nom: p.nom, adresse: p.adresse, role: p.role, origine: p.origine ?? 'sso', derniereConnexion: p.derniereConnexion ?? null, invitationEnvoyeeLe: p.invitationEnvoyeeLe ?? null, ...(p.direction == null ? {} : { direction: p.direction }) })

const REFUS = ['domaine_non_autorise', 'adresse_invalide', 'nom_invalide', 'role_invalide', 'dernier_architecte', 'propre_role', 'deja_present', 'personne_inconnue'] as const
type CodeRefus = (typeof REFUS)[number]
const estRefus = (c: string): c is CodeRefus => (REFUS as readonly string[]).includes(c)

const INDISPONIBLE: ErreurAnnuaire = { code: 'annuaire_indisponible' }

export const creerAnnuaireHub = (options: OptionsHub): AnnuairePersonnes => {
  if (!urlHubValide(options.url, options.httpDev === true)) throw new Error('URL du hub invalide : https attendu (http sur localhost seulement), sans identifiants')
  if (!MOTIF_JETON.test(options.jeton)) throw new Error('jeton du hub invalide')
  if (!MOTIF_CLIENT.test(options.client)) throw new Error('code client invalide')
  const racine = options.url.replace(/\/+$/, '')
  // Le spawner documente `CADRE_HUB_URL=https://hub.exemple.fr/api` : le préfixe `/api` n'est ajouté que s'il manque.
  const base = `${racine.endsWith('/api') ? racine : `${racine}/api`}/clients/${options.client}/personnes`
  const delai = options.delaiMs ?? DELAI_DEFAUT_MS
  const appeler: FetchHub = options.fetch ?? (async (url, init) => {
    const r = await fetch(url, init)
    return { status: r.status, text: () => r.text() }
  })
  const noter = (evenement: string, champs: Record<string, string | number>): void => {
    try {
      options.journaliser?.(evenement, champs)
    } catch {
      // Un journal défaillant ne change jamais la réponse.
    }
  }

  /** Envoie l'appel et lit le corps ; réseau, délai ou corps trop grand : indisponible (jamais le jeton dans une sortie). */
  const envoyer = async (action: string, methode: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, corps: unknown): Promise<Result<{ status: number; texte: string }, ErreurAnnuaire>> => {
    let reponse: ReponseHub
    let texte: string
    try {
      reponse = await appeler(url, {
        method: methode,
        headers: { authorization: `Bearer ${options.jeton}`, accept: 'application/json', ...(corps === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(corps === undefined ? {} : { body: JSON.stringify(corps) }),
        signal: AbortSignal.timeout(delai),
        redirect: 'error',
        credentials: 'omit',
      })
      texte = await reponse.text()
    } catch (e) {
      noter('annuaire_hub_injoignable', { action, cause: e instanceof Error ? e.name : 'inconnue' })
      return err(INDISPONIBLE)
    }
    if (texte.length > TAILLE_MAX_REPONSE) {
      noter('annuaire_hub_reponse_trop_grande', { action })
      return err(INDISPONIBLE)
    }
    return ok({ status: reponse.status, texte })
  }

  /** Traduit une réponse reçue : la réponse validée en succès, sinon l'erreur (refus de personne ou indisponible). */
  const interpreter = <S extends z.ZodType>(action: string, status: number, json: unknown, schema: S | null): Result<z.infer<S> | null, ErreurAnnuaire> => {
    if (status >= 200 && status < 300) {
      if (schema === null) return ok(null)
      const lu = schema.safeParse(json)
      if (lu.success) return ok(lu.data)
      noter('annuaire_hub_reponse_invalide', { action, statut: status })
      return err(INDISPONIBLE)
    }
    const code = ErreurHub.safeParse(json)
    if (code.success && estRefus(code.data.erreur)) return err({ code: 'personne_refusee', raison: code.data.erreur })
    // 401 (jeton), 403 (client), 404 (client), par_requis, annuaire_* et 5xx : le détail ne regarde pas la personne, il regarde l'exploitation.
    noter('annuaire_hub_refus', { action, statut: status, code: code.success ? code.data.erreur : 'inconnu' })
    return err(INDISPONIBLE)
  }

  /** Un appel : la réponse validée, ou l'erreur traduite. Le jeton n'apparaît dans aucune sortie. */
  const requete = async <S extends z.ZodType>(action: string, methode: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, corps: unknown, schema: S | null): Promise<Result<z.infer<S> | null, ErreurAnnuaire>> => {
    const recu = await envoyer(action, methode, url, corps)
    if (!recu.ok) return recu
    let json: unknown
    try {
      json = recu.valeur.texte === '' ? undefined : JSON.parse(recu.valeur.texte)
    } catch {
      json = undefined
    }
    return interpreter(action, recu.valeur.status, json, schema)
  }

  const idDans = (id: string): string => encodeURIComponent(id)

  return {
    actif: true,
    domainesAutorises: () => options.domaines,
    async lister() {
      const r = await requete('lister', 'GET', base, undefined, ListeHub)
      return r.ok ? ok((r.valeur as z.infer<typeof ListeHub>).personnes.map(versPersonne)) : r
    },
    async inviter(d) {
      const r = await requete('inviter', 'POST', base, { adresse: d.adresse, nom: d.nom, role: d.role, par: d.par }, UneHub)
      return r.ok ? ok(versPersonne((r.valeur as z.infer<typeof UneHub>).personne)) : r
    },
    async changerRole(id, role, par) {
      const r = await requete('changer_role', 'PATCH', `${base}/${idDans(id)}`, { role, par }, UneHub)
      return r.ok ? ok(versPersonne((r.valeur as z.infer<typeof UneHub>).personne)) : r
    },
    async retirerAcces(id, par) {
      const r = await requete('retirer', 'DELETE', `${base}/${idDans(id)}?par=${encodeURIComponent(par)}`, undefined, null)
      return r.ok ? ok(null) : r
    },
  }
}
