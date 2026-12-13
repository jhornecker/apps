import type { Action } from '@cadre/application'
import type { z } from 'zod'

/**
 * Catalogue d'API (UX-E18-F02, LLD `catalogue-api-tools` § 2.1) : chaque route se décrit au moment où elle s'enregistre.
 * Le registre est une donnée pure : le faux routeur de la maquette l'alimente de la même façon que Fastify.
 */
export type NatureRoute = 'lecture' | 'apercu' | 'commande'
export type MethodeRoute = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type EntreeCatalogue = {
  /** Nom stable : le nom du cas d'usage pour une commande, sinon dérivé de la méthode et du chemin. */
  readonly operation: string
  readonly methode: MethodeRoute
  readonly chemin: string
  readonly nature: NatureRoute
  /** Action de `PERMISSIONS` ; `null` seulement pour les routes sans action nommées (`ROUTES_SANS_ACTION`). */
  readonly action: Action | null
  readonly domaine: string
  readonly resume: string
  readonly entree?: z.ZodType
  readonly sortie?: z.ZodType | 'fichier' | 'flux'
  /** Ancien chemin (déprécié, même gestionnaire) pendant la migration vers les chemins par ressource (UX-E18-F11). */
  readonly alias?: string
}

/** Les trois routes sans action de droits (LLD § 1.2) : sonde, identité, ouverture de l'écran Utilisateurs. */
export const ROUTES_SANS_ACTION: readonly string[] = ['GET /sante', 'GET /moi', 'GET /parametrage/personnes/acces']

/** Commandes dont la méthode est POST mais qui ne font que lire (exports) : nature écrite, jamais déduite de la méthode (RG-CAT-02). */
export const COMMANDES_EN_LECTURE: ReadonlySet<string> = new Set([
  'exporterSlideGaps', 'exporterSlideRoadmap', 'exporterRoadmap', 'exporterNotationParc', 'telechargerSchemaEvaluation', 'exporterListe',
])

type Etat = { entrees: EntreeCatalogue[]; domaine: string; fastify: string[] }
const etats = new WeakMap<object, Etat>()
const etatDe = (serveur: object): Etat => {
  let e = etats.get(serveur)
  if (e === undefined) { e = { entrees: [], domaine: 'general', fastify: [] }; etats.set(serveur, e) }
  return e
}

/** Routes que le catalogue annonce, anciens chemins compris (`POST /commandes/<nom>` en alias déprécié) : doit égaler les routes réellement enregistrées. */
export const routesDeclareesDe = (serveur: object): readonly string[] =>
  etatDe(serveur).entrees.flatMap((e) => [`${e.methode} ${e.chemin}`, ...(e.alias === undefined ? [] : [`POST ${e.alias}`])])

export const catalogueDe = (serveur: object): readonly EntreeCatalogue[] => etatDe(serveur).entrees

/** Range les routes enregistrées par `fn` dans le domaine donné (un domaine = un fichier `routes-<domaine>.ts`). */
export const enDomaine = (serveur: object, domaine: string, fn: () => void): void => {
  const e = etatDe(serveur)
  const avant = e.domaine
  e.domaine = domaine
  try { fn() } finally { e.domaine = avant }
}

const mots = (nom: string): string => nom.replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
const phrase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** Nom d'opération dérivé du chemin pour une lecture : `GET /objets/:id/lots` → `get_objets_id_lots`. */
export const operationDeChemin = (methode: string, chemin: string): string =>
  `${methode.toLowerCase()}_${chemin.replaceAll(/[:/.-]+/g, '_').replace(/^_|_$/g, '')}`

/** Action d'une route, retrouvée sans l'exécuter : le gestionnaire est appelé avec un faux jeu de cas d'usage qui note le premier nom lu. */
export const actionLue = (appeler: (cas: never, e: never) => unknown): string | null => {
  let lu: string | null = null
  const fin = Symbol('fin')
  const fonction = (nom: string) => (): never => { lu ??= nom; throw fin }
  const cas = new Proxy({}, { get: (_c, nom) => (typeof nom === 'string' ? fonction(nom) : undefined) })
  const tout: unknown = new Proxy(function () { return undefined }, { get: (_t, p) => (p === Symbol.toPrimitive ? () => '' : tout), apply: () => tout })
  try {
    const r = appeler(cas as never, tout as never)
    if (r instanceof Promise) r.catch(() => undefined)
  } catch { /* le faux cas d'usage interrompt toujours l'appel */ }
  return lu
}

export type DescriptionRoute = {
  readonly methode: MethodeRoute
  readonly chemin: string
  readonly operation?: string
  readonly nature?: NatureRoute
  readonly action?: Action | null
  readonly resume?: string
  readonly entree?: z.ZodType
  readonly sortie?: z.ZodType | 'fichier' | 'flux'
  readonly alias?: string
}

/** Inscrit une route au catalogue. À appeler à côté de chaque route écrite à la main (`routeDecrite`) ; `commande()` et `lecture()` le font seules. */
export const decrire = (serveur: object, d: DescriptionRoute): void => {
  const e = etatDe(serveur)
  const operation = d.operation ?? operationDeChemin(d.methode, d.chemin)
  e.entrees.push({
    operation,
    methode: d.methode,
    chemin: d.chemin,
    nature: d.nature ?? (d.methode === 'GET' ? 'lecture' : 'commande'),
    action: d.action ?? null,
    domaine: e.domaine,
    resume: d.resume ?? phrase(mots(d.operation ?? d.action ?? operation)),
    ...(d.entree === undefined ? {} : { entree: d.entree }),
    ...(d.sortie === undefined ? {} : { sortie: d.sortie }),
    ...(d.alias === undefined ? {} : { alias: d.alias }),
  })
}

/** Routes réellement enregistrées par Fastify (hook `onRoute`), au format `METHODE /gabarit` : sert au test « toute route est décrite, et l'inverse ». */
export const noterRouteFastify = (serveur: object, methode: string, chemin: string): void => {
  if (methode === 'HEAD' || methode === 'OPTIONS') return
  etatDe(serveur).fastify.push(`${methode} ${chemin.replaceAll('([^/:]+)', '')}`)
}
export const routesFastifyDe = (serveur: object): readonly string[] => etatDe(serveur).fastify

/** Compteur d'appels par ancien chemin (UX-E18-F11) : sans argument ni identité, il dit quand plus personne n'appelle un alias. */
const appelsAlias = new WeakMap<object, Map<string, number>>()
export const compterAlias = (serveur: object, alias: string): void => {
  const m = appelsAlias.get(serveur) ?? new Map<string, number>()
  appelsAlias.set(serveur, m)
  m.set(alias, (m.get(alias) ?? 0) + 1)
}
export const compteursAlias = (serveur: object): ReadonlyMap<string, number> => appelsAlias.get(serveur) ?? new Map()
