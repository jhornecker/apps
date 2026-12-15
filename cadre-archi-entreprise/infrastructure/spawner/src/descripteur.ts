import { domainToASCII } from 'node:url'
import { parse } from 'yaml'
import { z } from 'zod'
import { estDomainePublic } from './domaines-publics.ts'

/**
 * Descripteur client (LLD deploiement-multi-client § 2.1) : source de vérité unique d'un client.
 * Il ne contient AUCUN secret : le schéma est strict (toute clé inconnue est refusée, donc aussi une clé `secret` égarée).
 */

export const MOTIF_CODE_CLIENT = /^[a-z0-9-]{2,30}$/
const MOTIF_VERSION = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/
const MOTIF_DOMAINE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/
const MOTIF_MEMOIRE = /^[1-9][0-9]{0,5}[kmg]$/i
const MOTIF_CPU = /^(?:[0-9]+|[0-9]+\.[0-9]+)$/

export const DONNEES_DEPART = ['aucun', 'demo-assurance', 'demo-hopital'] as const
export const TOPOLOGIES = ['groupee', 'separee'] as const
export const ETATS = ['actif', 'arrete', 'supprime'] as const
export const PILOTES_CLIENT = ['compose', 'kubernetes', 'ecs'] as const

export type CodeClient = string

const codeClient = z.string().regex(MOTIF_CODE_CLIENT, 'code client attendu : 2 à 30 caractères parmi a-z, 0-9 et -')

/** Texte sans retour à la ligne ni virgule (valeurs qui seront jointes par des virgules ou posées dans une variable). */
const texteSimple = z.string().trim().min(1).max(300).regex(/^[^\r\n,]+$/, 'ni retour à la ligne ni virgule')
const texteLibre = z.string().trim().min(1).max(300).regex(/^[^\r\n]+$/, 'pas de retour à la ligne')
const urlHttps = z
  .url()
  .max(500)
  .refine((v) => v.startsWith('https://'), 'URL https attendue')
  .refine((v) => {
    const u = new URL(v)
    return u.username === '' && u.password === ''
  }, 'identifiants interdits dans une URL')
const entierPositif = z.number().int().positive()

/** Normalise un domaine : minuscules, IDN en punycode, point final retiré. Retourne `undefined` si invalide. */
export const normaliserDomaine = (brut: string): string | undefined => {
  const nettoye = brut.trim().toLowerCase().replace(/\.$/, '')
  if (nettoye === '' || /[\s@/:]/.test(nettoye)) return undefined
  const ascii = domainToASCII(nettoye)
  return MOTIF_DOMAINE.test(ascii) ? ascii : undefined
}

/**
 * Liste « a.fr, b.fr » de CADRE_DOMAINES_OPERATEUR : domaines de l'opérateur admis chez TOUS les clients (ses propres
 * comptes, pour administrer chaque stack). Hors règle « un domaine = un seul client ». Un domaine invalide arrête tout.
 */
export const domainesOperateur = (brut: string | undefined): string[] => {
  const sortie: string[] = []
  for (const morceau of (brut ?? '').split(',')) {
    if (morceau.trim() === '') continue
    const d = normaliserDomaine(morceau)
    if (d === undefined) throw new ErreurDescripteur(`CADRE_DOMAINES_OPERATEUR : domaine invalide « ${morceau.trim()} »`)
    if (!sortie.includes(d)) sortie.push(d)
  }
  return sortie
}

/** CADRE_CHARGEMENT du spawner : verrou du chargement d'un jeu de données dans l'API des clients. Absent : « inactif » (production). */
export type Chargement = 'actif' | 'inactif'
export const chargementJeu = (brut: string | undefined): Chargement => {
  const v = (brut ?? '').trim().toLowerCase()
  if (v === '' || v === 'inactif') return 'inactif'
  if (v === 'actif') return 'actif'
  throw new ErreurDescripteur(`CADRE_CHARGEMENT : « actif » ou « inactif » attendu, reçu « ${(brut ?? '').trim()} »`)
}

const domainesAutorises = z
  .array(z.string())
  .min(1, 'au moins un domaine de messagerie est exigé')
  .transform((liste, ctx) => {
    const sortie: string[] = []
    for (const brut of liste) {
      const domaine = normaliserDomaine(brut)
      if (domaine === undefined) {
        ctx.issues.push({ code: 'custom', message: `domaine invalide : ${brut}`, input: brut })
        continue
      }
      if (estDomainePublic(domaine)) {
        ctx.issues.push({ code: 'custom', message: `domaine_public : ${domaine} est une messagerie grand public`, input: brut })
        continue
      }
      if (!sortie.includes(domaine)) sortie.push(domaine)
    }
    return sortie
  })

const groupes = z.array(texteSimple).default([])

const idp = z.strictObject({
  issuer: urlHttps,
  client_id: texteSimple,
  audience: texteSimple,
  claim_groupes: texteSimple.default('roles'),
  scopes: texteLibre.default('openid profile email'),
  groupes: z
    .strictObject({ architecte: groupes, decideur: groupes, porteur: groupes, lecteur: groupes, responsable_production: groupes })
    .prefault({}),
})

const mcp = z.strictObject({
  actif: z.boolean().default(false),
  /** Audience distincte de celle de l'API (exigée si actif). */
  audience: texteSimple.optional(),
  /** URL publique du point d'accès ; défaut `<url>/mcp`. */
  url: urlHttps.optional(),
  scopes: texteLibre.optional(),
  origines: texteLibre.optional(),
  debit_max: entierPositif.optional(),
  debit_fenetre_s: entierPositif.optional(),
  reindex_s: entierPositif.optional(),
})

const assistant = z.strictObject({
  fournisseur: z.enum(['aucun', 'openai', 'anthropic']).default('aucun'),
  url: urlHttps.optional(),
  modele: texteSimple.optional(),
  modele_simple: texteSimple.optional(),
  modele_orchestration: texteSimple.optional(),
  modele_analyse: texteSimple.optional(),
  delai_ms: entierPositif.optional(),
  max_jetons: entierPositif.optional(),
  reflexion: texteSimple.optional(),
  chat_contexte_jetons: entierPositif.default(24000),
  chat_conservation_jours: entierPositif.default(30),
})

const notifications = z.strictObject({
  mode: z.enum(['aucun', 'graph', 'smtp']).default('aucun'),
  expediteur: texteSimple.optional(),
  /** Langue des gabarits de mail ; défaut : langue du client. */
  langue: z.string().regex(/^[a-z]{2}$/).optional(),
  intervalle_min: z.number().int().min(0).max(1440).default(60),
  graph_tenant: texteSimple.optional(),
  graph_client_id: texteSimple.optional(),
  smtp_hote: texteSimple.optional(),
  smtp_port: z.number().int().min(1).max(65535).optional(),
  smtp_tls_implicite: z.boolean().optional(),
  smtp_utilisateur: texteLibre.optional(),
})

const transcriptions = z.strictObject({
  defaut: z.enum(['teams', 'plaud', 'manuel']).default('teams'),
  teams_tenant: texteSimple.optional(),
  teams_client_id: texteSimple.optional(),
  teams_organisateur: texteSimple.optional(),
  plaud_url: urlHttps.optional(),
  plaud_outil: texteSimple.optional(),
})

const offre = z.strictObject({
  extensions: z.array(z.enum(['architecture', 'aucune'])).min(1).default(['architecture']),
  licence_paliers: z.array(z.number().int().min(1).max(100000)).min(1).max(10).default([25, 50, 100, 250, 500]),
  mcp: mcp.prefault({}),
  assistant: assistant.prefault({}),
  notifications: notifications.prefault({}),
  transcriptions: transcriptions.prefault({}),
  /** Gabarits pptx propres au client, montés depuis `<racine>/clients/<code>/gabarits` (jamais dans le dépôt). */
  gabarits_rendu: z.boolean().default(false),
})

const ressources = z.strictObject({
  memoire_api: z.string().regex(MOTIF_MEMOIRE, 'mémoire attendue, ex. 1g ou 512m').default('1g'),
  cpu_api: z.coerce.string().regex(MOTIF_CPU, 'nombre de CPU attendu, ex. 1.0').default('1.0'),
  memoire_front: z.string().regex(MOTIF_MEMOIRE).default('512m'),
  cpu_front: z.coerce.string().regex(MOTIF_CPU).default('0.5'),
  memoire_rendu: z.string().regex(MOTIF_MEMOIRE).default('512m'),
  cpu_rendu: z.coerce.string().regex(MOTIF_CPU).default('0.5'),
  memoire_mcp: z.string().regex(MOTIF_MEMOIRE).default('256m'),
  cpu_mcp: z.coerce.string().regex(MOTIF_CPU).default('0.25'),
})

export const schemaDescripteur = z
  .strictObject({
    code: codeClient,
    nom: texteLibre,
    version: z.string().regex(MOTIF_VERSION, 'tag d\'image attendu'),
    url: urlHttps.refine((v) => MOTIF_DOMAINE.test(new URL(v).hostname), 'nom de domaine attendu dans l\'URL'),
    fuseau: texteSimple.default('Europe/Paris'),
    langue: z.string().regex(/^[a-z]{2}$/, 'code de langue à deux lettres').default('fr'),
    session_duree_s: entierPositif.optional(),
    idp,
    offre: offre.prefault({}),
    donnees_depart: z.enum(DONNEES_DEPART).default('aucun'),
    domaines_autorises: domainesAutorises,
    ressources: ressources.prefault({}),
    kubernetes: z.strictObject({ topologie: z.enum(TOPOLOGIES).default('separee') }).prefault({}),
    /** Hébergement du client (choisi dans le hub). Absent : le pilote global du spawner (`--pilote`, défaut compose) s'applique. */
    pilote: z.enum(PILOTES_CLIENT).optional(),
    etat: z.enum(ETATS).default('actif'),
  })
  .superRefine((d, ctx) => {
    const { mcp: m, notifications: n } = d.offre
    if (m.actif) {
      if (m.audience === undefined) ctx.addIssue({ code: 'custom', path: ['offre', 'mcp', 'audience'], message: 'audience MCP exigée quand le MCP est actif' })
      else if (m.audience === d.idp.audience) ctx.addIssue({ code: 'custom', path: ['offre', 'mcp', 'audience'], message: 'l\'audience MCP doit différer de celle de l\'API' })
    }
    if (n.mode === 'graph' && (n.graph_tenant === undefined || n.graph_client_id === undefined || n.expediteur === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['offre', 'notifications'], message: 'mode graph : graph_tenant, graph_client_id et expediteur exigés' })
    }
    if (n.mode === 'smtp' && (n.smtp_hote === undefined || n.expediteur === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['offre', 'notifications'], message: 'mode smtp : smtp_hote et expediteur exigés' })
    }
  })

export type Descripteur = z.output<typeof schemaDescripteur>

export class ErreurDescripteur extends Error {}

const formaterIssues = (issues: readonly z.core.$ZodIssue[]): string =>
  issues.map((i) => `${i.path.length > 0 ? i.path.map(String).join('.') : '(racine)'} : ${i.message}`).join('\n')

/** Valide un objet déjà lu. Les messages citent le chemin et la règle, jamais la valeur reçue. */
export const validerDescripteur = (brut: unknown): Descripteur => {
  const r = schemaDescripteur.safeParse(brut)
  if (!r.success) throw new ErreurDescripteur(`Descripteur invalide :\n${formaterIssues(r.error.issues)}`)
  return r.data
}

/** Lit un `client.yaml` (texte). Une erreur de syntaxe YAML ne reproduit pas le contenu du fichier. */
export const lireDescripteur = (texte: string): Descripteur => {
  let brut: unknown
  try {
    brut = parse(texte)
  } catch {
    throw new ErreurDescripteur('Descripteur invalide : YAML illisible')
  }
  return validerDescripteur(brut)
}

export type ConflitDomaine = { readonly domaine: string; readonly autreClient: CodeClient; readonly autreDomaine: string }

/** Deux domaines se recouvrent s'ils sont égaux ou si l'un est un sous-domaine de l'autre. */
const serecouvrent = (a: string, b: string): boolean => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`)

/**
 * Fonction pure : domaines du descripteur déjà pris par un AUTRE client (refus `domaine_deja_pris`).
 * Les descripteurs `supprime` et celui du même code sont ignorés, ainsi que les domaines de l'opérateur (`exemptes`,
 * CADRE_DOMAINES_OPERATEUR) et leurs sous-domaines : ils sont admis chez tous les clients.
 */
export const domainesDejaPris = (d: Pick<Descripteur, 'code' | 'domaines_autorises'>, autres: readonly Pick<Descripteur, 'code' | 'domaines_autorises' | 'etat'>[], exemptes: readonly string[] = []): readonly ConflitDomaine[] => {
  const exempte = (x: string): boolean => exemptes.some((e) => x === e || x.endsWith(`.${e}`))
  const conflits: ConflitDomaine[] = []
  for (const autre of autres) {
    if (autre.code === d.code || autre.etat === 'supprime') continue
    for (const domaine of d.domaines_autorises) {
      if (exempte(domaine)) continue
      for (const autreDomaine of autre.domaines_autorises) {
        if (exempte(autreDomaine)) continue
        if (serecouvrent(domaine, autreDomaine)) conflits.push({ domaine, autreClient: autre.code, autreDomaine })
      }
    }
  }
  return conflits
}

/** Lève `ErreurDescripteur` si un domaine est déjà pris. */
/**
 * Une URL = un seul client (deux routeurs Traefik sur le même hôte : le trafic de l'un peut partir vers l'autre) ; une application CIAM = un seul client
 * (sinon les architectes d'un client gèrent les rôles de l'autre). Les clients supprimés ne comptent pas.
 */
export const verifierUrlEtAppliLibres = (d: Pick<Descripteur, 'code' | 'url' | 'idp'>, autres: readonly Pick<Descripteur, 'code' | 'url' | 'idp' | 'etat'>[]): void => {
  const hote = (u: string): string => {
    try {
      return new URL(u).hostname.toLowerCase()
    } catch {
      return u.toLowerCase()
    }
  }
  const erreurs: string[] = []
  for (const a of autres) {
    if (a.code === d.code || a.etat === 'supprime') continue
    if (hote(a.url) === hote(d.url)) erreurs.push(`url_deja_prise : ${hote(d.url)} (client ${a.code})`)
    if (a.idp.client_id.toLowerCase() === d.idp.client_id.toLowerCase()) erreurs.push(`application_deja_prise : ${d.idp.client_id} (client ${a.code})`)
  }
  if (erreurs.length > 0) throw new ErreurDescripteur(erreurs.join('\n'))
}

export const verifierDomainesLibres = (d: Pick<Descripteur, 'code' | 'domaines_autorises'>, autres: readonly Pick<Descripteur, 'code' | 'domaines_autorises' | 'etat'>[], exemptes: readonly string[] = []): void => {
  const conflits = domainesDejaPris(d, autres, exemptes)
  if (conflits.length > 0) {
    throw new ErreurDescripteur(conflits.map((c) => `domaine_deja_pris : ${c.domaine} recouvre ${c.autreDomaine} (client ${c.autreClient})`).join('\n'))
  }
}
