import { parse } from 'yaml'
import type { FichiersRendus } from './rendu-compose.ts'

/**
 * Cohérence des variables (LLD § 2.2) : une nouvelle variable de l'application ne doit pas être oubliée par le gabarit.
 * Trois sources sont comparées :
 *   1. le `docker-compose.yml` racine (ce que la stack de développement passe aux conteneurs) ;
 *   2. `packages/api/src/configuration.ts` (ce que l'API lit) ;
 *   3. le gabarit du spawner (rendu d'un descripteur qui active toutes les options).
 * Les exceptions ci-dessous sont explicites : chacune dit pourquoi une variable n'est pas rendue.
 */

/** Variables du compose racine que le gabarit ne rend volontairement pas. */
export const EXCEPTIONS_COMPOSE_RACINE: Readonly<Record<string, string>> = {
  CADRE_CHARGEMENT: 'verrou du chargement d\'un jeu de données (inactif par défaut) : réglage de l\'opérateur, rendu par le spawner de la branche infra (à retirer de cette liste à la réintégration)',
  CADRE_PORT: 'port publié du front en développement : en client, le front n\'a aucun port publié (routé par Traefik)',
}

/** Variables lues par l'API que le descripteur n'expose pas : le défaut de l'application s'applique à tous les clients. */
export const EXCEPTIONS_CONFIGURATION: Readonly<Record<string, string>> = {
  CADRE_API_HOTE: 'fixée par l\'image de l\'API (0.0.0.0)',
  CADRE_API_PORT: 'fixée par l\'image de l\'API (4000), que le front vise par NUXT_API_URL',
  CADRE_IMPORT_TAILLE_MAX: 'réglage d\'exploitation, défaut de l\'application (10 Mio)',
  CADRE_DOCUMENTS_TAILLE_MAX: 'réglage d\'exploitation, défaut de l\'application (20 Mio)',
  CADRE_RENDU_DELAI_MS: 'réglage d\'exploitation, défaut de l\'application (30 s)',
  CADRE_JOURNAL_NIVEAU: 'réglage d\'exploitation, défaut de l\'application (info)',
  CADRE_DEBIT_MAX: 'limitation de débit : défaut de l\'application',
  CADRE_DEBIT_FENETRE_S: 'limitation de débit : défaut de l\'application',
  CADRE_ENDOFLIFE: 'synchronisation endoflife.date : active par défaut, l\'API sort déjà vers Internet',
  CADRE_ENDOFLIFE_URL: 'défaut de l\'application (https://endoflife.date)',
  CADRE_ENDOFLIFE_DELAI_MS: 'défaut de l\'application (10 s)',
  CADRE_CHARGEMENT: 'verrou du chargement d\'un jeu de données (« actif » / « inactif », défaut inactif) : réglage de l\'opérateur, rendu par le spawner de la branche infra (à retirer de cette liste à la réintégration)',
  CADRE_HUB_HTTP_DEV: 'rendue seulement quand CADRE_HUB_URL vise http://host.docker.internal (essai sur un poste)',
}

/**
 * Variables que le gabarit rend EN AVANT de leur consommateur : ni le compose racine ni `configuration.ts` ne les lisent encore.
 * Quand l'application les lira, le test échoue (exception obsolète) : retirer alors l'entrée ci-dessous.
 */
export const RENDUES_SANS_CONSOMMATEUR: Readonly<Record<string, string>> = {
  CADRE_CHARGEMENT: 'verrou du chargement d\'un jeu de données (réglage de l\'opérateur, inactif par défaut) : lu par l\'API dès que la fonction du fil export est réintégrée',
}

/** Variables de développement ou de calibrage : ne doivent JAMAIS apparaître dans un déploiement client. */
export const VARIABLES_JAMAIS_DEPLOYEES: Readonly<Record<string, string>> = {
  CADRE_DEBUG_JETON: 'journalise les revendications décodées d\'un jeton refusé : développement seulement',
  CADRE_CALIBRAGE_PRIVE: 'calibrage interne, hors déploiement',
  CADRE_MAQUETTE: 'mode maquette du front, hors déploiement',
}

/** Rôles dont les groupes sont lus par `CADRE_GROUPES_<ROLE>` (déduits d'une boucle dans configuration.ts). */
const ROLES = ['ARCHITECTE', 'DECIDEUR', 'PORTEUR', 'LECTEUR'] as const

const MOTIF_VARIABLE = /^(CADRE|NUXT)_[A-Z0-9_]+$/

const clesEnvironnement = (compose: unknown): string[] => {
  if (typeof compose !== 'object' || compose === null) return []
  const services = (compose as { services?: Record<string, { environment?: Record<string, unknown> | string[] }> }).services ?? {}
  const sortie: string[] = []
  for (const service of Object.values(services)) {
    const env = service.environment
    if (Array.isArray(env)) sortie.push(...env.map((l) => l.split('=')[0] ?? ''))
    else if (env !== undefined) sortie.push(...Object.keys(env))
  }
  return sortie
}

const filtrer = (noms: Iterable<string>): ReadonlySet<string> => new Set([...noms].filter((n) => MOTIF_VARIABLE.test(n)))

/** Variables CADRE_* / NUXT_* du compose racine : clés d'environnement et références `${VAR}` (commentaires ignorés). */
export const variablesComposeRacine = (texte: string): ReadonlySet<string> => {
  const doc: unknown = parse(texte)
  const refs = [...JSON.stringify(doc).matchAll(/\$\{((?:CADRE|NUXT)_[A-Z0-9_]+)/g)].map((m) => m[1] ?? '')
  return filtrer([...clesEnvironnement(doc), ...refs])
}

/** Variables rendues par le gabarit : clés d'environnement de chaque service et noms du `.env`. */
export const variablesGabarit = (rendu: FichiersRendus): ReadonlySet<string> => {
  const dansEnv = rendu['.env'].split('\n').map((l) => l.split('=')[0] ?? '')
  return filtrer([...clesEnvironnement(parse(rendu['compose.yml'])), ...dansEnv])
}

/** Variables lues par `configuration.ts` : noms littéraux entre apostrophes, plus `CADRE_GROUPES_<ROLE>`. */
export const variablesConfiguration = (texte: string): ReadonlySet<string> => {
  const noms = [...texte.matchAll(/'((?:CADRE|NUXT)_[A-Z0-9_]+)'/g)].map((m) => m[1] ?? '')
  if (texte.includes('`CADRE_GROUPES_${')) noms.push(...ROLES.map((r) => `CADRE_GROUPES_${r}`))
  return filtrer(noms)
}

export type RapportCoherence = {
  /** Dans le compose racine mais ni rendues ni en exception. */
  readonly oublieesDuComposeRacine: readonly string[]
  /** Lues par configuration.ts mais ni rendues ni en exception. */
  readonly oublieesDeLaConfiguration: readonly string[]
  /** Exceptions qui sont en fait rendues par le gabarit (liste obsolète). */
  readonly exceptionsObsoletes: readonly string[]
  /** Entrées de RENDUES_SANS_CONSOMMATEUR que le gabarit ne rend plus, ou que l'application lit déjà (liste à mettre à jour). */
  readonly renduesEnAvanceObsoletes: readonly string[]
  /** Variables de développement présentes dans le gabarit (interdit). */
  readonly interditesRendues: readonly string[]
}

export const comparerVariables = (entrees: { readonly composeRacine: string; readonly configurationTs: string; readonly rendu: FichiersRendus }): RapportCoherence => {
  const gabarit = variablesGabarit(entrees.rendu)
  const racine = variablesComposeRacine(entrees.composeRacine)
  const configuration = variablesConfiguration(entrees.configurationTs)
  const manque = (source: ReadonlySet<string>, exceptions: Readonly<Record<string, string>>): string[] =>
    [...source].filter((v) => !gabarit.has(v) && !(v in exceptions)).sort()
  return {
    oublieesDuComposeRacine: manque(racine, EXCEPTIONS_COMPOSE_RACINE),
    oublieesDeLaConfiguration: manque(configuration, EXCEPTIONS_CONFIGURATION),
    exceptionsObsoletes: [...Object.keys(EXCEPTIONS_COMPOSE_RACINE), ...Object.keys(EXCEPTIONS_CONFIGURATION)].filter((v) => gabarit.has(v)).sort(),
    renduesEnAvanceObsoletes: Object.keys(RENDUES_SANS_CONSOMMATEUR).filter((v) => !gabarit.has(v) || racine.has(v) || configuration.has(v)).sort(),
    interditesRendues: Object.keys(VARIABLES_JAMAIS_DEPLOYEES).filter((v) => gabarit.has(v)).sort(),
  }
}
