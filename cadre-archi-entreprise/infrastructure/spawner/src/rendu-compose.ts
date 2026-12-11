import { Scalar, stringify } from 'yaml'
import type { Descripteur } from './descripteur.ts'
import { secretsManquants, type NomSecret, type Secrets } from './secrets.ts'

/**
 * Rendu du pilote Docker Compose (LLD § 2.2) : fonction PURE, sans Docker ni système de fichiers.
 * Le gabarit reprend à l'identique le durcissement du `docker-compose.yml` racine ; seuls changent l'image (versionnée,
 * au lieu de `build:`), les volumes et réseaux (préfixés par le projet `cadre-<code>`, donc sans `name:`) et l'entrée
 * (le front n'a plus de port publié : il est routé par le proxy partagé Traefik).
 */

export const REGISTRE_IMAGES = 'ghcr.io/jhornecker'
export const RESEAU_PROXY = 'cadre-proxy'
export const RACINE_PAR_DEFAUT = '/srv/cadre'
export const RESOLVEUR_TLS_PAR_DEFAUT = 'letsencrypt'
export const PORT_FRONT = 3000
export const PORT_MCP = 4100

export type OptionsRendu = {
  /** Racine du registre sur la VM (chemin absolu) : jeux de démonstration, gabarits du client. */
  readonly racine: string
  /** Nom du résolveur de certificats du proxy (voir `proxy.ts`). */
  readonly resolveurTls?: string
}

export type FichiersRendus = { readonly 'compose.yml': string; readonly '.env': string }

export class ErreurRendu extends Error {}

/** Nom du projet Compose d'un client : préfixe de ses volumes, réseaux et conteneurs. */
export const nomProjet = (code: string): string => `cadre-${code}`

/** Volumes de données du client (nommés `<projet>_<volume>` par Compose). */
export const VOLUMES = ['referentiel', 'preparation', 'traces', 'conversations'] as const

type Env = Record<string, string>

/** Échappe `$` (interpolation Compose) dans une valeur littérale issue du descripteur. */
const lit = (v: string | number | boolean): string => String(v).split('$').join('$$')

/** Référence à un secret du `.env` : obligatoire (erreur nommée) ou facultative (vide). */
const secretObligatoire = (nom: NomSecret): string => `\${${nom}:?${nom} manque dans .env}`
const secretFacultatif = (nom: NomSecret): string => `\${${nom}:-}`

/** Ajoute `nom` seulement si la valeur est définie (les variables vides laissent jouer les défauts de l'application). */
const si = (env: Env, nom: string, valeur: string | number | boolean | undefined): void => {
  if (valeur !== undefined) env[nom] = lit(valeur)
}

const racineDuHote = (d: Descripteur): string => new URL(d.url).hostname

/** Durcissement du `docker-compose.yml` racine ; objet neuf à chaque appel (pas d'alias YAML dans le rendu). */
const durcissement = () => ({
  read_only: true,
  cap_drop: ['ALL'],
  security_opt: ['no-new-privileges:true'],
  tmpfs: ['/tmp'],
  restart: 'unless-stopped',
})

/** `restart: "no"` doit rester entre guillemets (booléen en YAML 1.1). */
const jamais = (): Scalar => {
  const s = new Scalar('no')
  s.type = Scalar.QUOTE_DOUBLE
  return s
}

const limites = (memoire: string, cpus: string): Record<string, unknown> => ({ resources: { limits: { cpus, memory: memoire } } })

const image = (brique: 'api' | 'front' | 'mcp' | 'rendu', d: Descripteur): string => `${REGISTRE_IMAGES}/cadre-${brique}:${d.version}`

const variablesOidcCommunes = (d: Descripteur): Env => {
  const env: Env = {}
  env['CADRE_OIDC_ISSUER'] = lit(d.idp.issuer)
  return env
}

const variablesGroupes = (d: Descripteur): Env => ({
  CADRE_OIDC_CLAIM_GROUPES: lit(d.idp.claim_groupes),
  CADRE_GROUPES_ARCHITECTE: lit(d.idp.groupes.architecte.join(',')),
  CADRE_GROUPES_DECIDEUR: lit(d.idp.groupes.decideur.join(',')),
  CADRE_GROUPES_PORTEUR: lit(d.idp.groupes.porteur.join(',')),
  CADRE_GROUPES_LECTEUR: lit(d.idp.groupes.lecteur.join(',')),
})

const variablesApi = (d: Descripteur, secrets: Secrets): Env => {
  const { assistant: a, notifications: n, transcriptions: t } = d.offre
  const env: Env = {
    CADRE_REFERENTIEL: '/data/referentiel',
    CADRE_PREPARATION: '/data/preparation',
    // Index SQLite : dérivé et reconstruit à chaque démarrage, donc dans /tmp (seul dossier inscriptible).
    CADRE_INDEX: '/tmp/index.db',
    ...variablesOidcCommunes(d),
    CADRE_OIDC_AUDIENCE: lit(d.idp.audience),
    ...variablesGroupes(d),
    CADRE_RENDU_URL: 'http://rendu-python:8000',
    CADRE_RENDU_LANGUE: lit(d.langue),
    CADRE_RENDU_CLIENT: lit(d.code),
    CADRE_EXTENSIONS: lit(d.offre.extensions.join(',')),
    CADRE_LICENCE_PALIERS: lit(d.offre.licence_paliers.join(',')),
    CADRE_FUSEAU_HORAIRE: lit(d.fuseau),
    CADRE_DOMAINES_AUTORISES: lit(d.domaines_autorises.join(',')),
    CADRE_ASSISTANT_FOURNISSEUR: lit(a.fournisseur),
  }
  if (secrets.CADRE_ASSISTANT_CLE !== undefined) env['CADRE_ASSISTANT_CLE'] = secretFacultatif('CADRE_ASSISTANT_CLE')
  si(env, 'CADRE_ASSISTANT_URL', a.url)
  si(env, 'CADRE_ASSISTANT_MODELE', a.modele)
  si(env, 'CADRE_ASSISTANT_MODELE_SIMPLE', a.modele_simple)
  si(env, 'CADRE_ASSISTANT_MODELE_ORCHESTRATION', a.modele_orchestration)
  si(env, 'CADRE_ASSISTANT_MODELE_ANALYSE', a.modele_analyse)
  si(env, 'CADRE_ASSISTANT_DELAI_MS', a.delai_ms)
  si(env, 'CADRE_ASSISTANT_MAX_JETONS', a.max_jetons)
  si(env, 'CADRE_ASSISTANT_REFLEXION', a.reflexion)
  env['CADRE_TRACES_IA'] = '/data/traces/ia.jsonl'
  env['CADRE_CONVERSATIONS'] = '/data/conversations'
  env['CADRE_CHAT_CONTEXTE_JETONS'] = lit(a.chat_contexte_jetons)
  env['CADRE_CHAT_CONSERVATION_JOURS'] = lit(a.chat_conservation_jours)
  env['CADRE_URL_PUBLIQUE'] = lit(d.url)
  env['CADRE_NOTIFICATION_MODE'] = lit(n.mode)
  si(env, 'CADRE_NOTIFICATION_EXPEDITEUR', n.expediteur)
  env['CADRE_NOTIFICATIONS_LANGUE'] = lit(n.langue ?? d.langue)
  env['CADRE_NOTIFICATIONS_INTERVALLE_MIN'] = lit(n.intervalle_min)
  si(env, 'CADRE_GRAPH_TENANT', n.graph_tenant)
  si(env, 'CADRE_GRAPH_CLIENT_ID', n.graph_client_id)
  if (secrets.CADRE_GRAPH_CLIENT_SECRET !== undefined) env['CADRE_GRAPH_CLIENT_SECRET'] = secretFacultatif('CADRE_GRAPH_CLIENT_SECRET')
  env['CADRE_TRANSCRIPTIONS_DEFAUT'] = lit(t.defaut)
  si(env, 'CADRE_TEAMS_TENANT', t.teams_tenant)
  si(env, 'CADRE_TEAMS_CLIENT_ID', t.teams_client_id)
  if (secrets.CADRE_TEAMS_CLIENT_SECRET !== undefined) env['CADRE_TEAMS_CLIENT_SECRET'] = secretFacultatif('CADRE_TEAMS_CLIENT_SECRET')
  si(env, 'CADRE_TEAMS_ORGANISATEUR', t.teams_organisateur)
  si(env, 'CADRE_PLAUD_MCP_URL', t.plaud_url)
  if (secrets.CADRE_PLAUD_MCP_JETON !== undefined) env['CADRE_PLAUD_MCP_JETON'] = secretFacultatif('CADRE_PLAUD_MCP_JETON')
  si(env, 'CADRE_PLAUD_MCP_OUTIL', t.plaud_outil)
  si(env, 'CADRE_SMTP_HOTE', n.smtp_hote)
  si(env, 'CADRE_SMTP_PORT', n.smtp_port)
  si(env, 'CADRE_SMTP_TLS_IMPLICITE', n.smtp_tls_implicite)
  si(env, 'CADRE_SMTP_UTILISATEUR', n.smtp_utilisateur)
  if (secrets.CADRE_SMTP_MOT_DE_PASSE !== undefined) env['CADRE_SMTP_MOT_DE_PASSE'] = secretFacultatif('CADRE_SMTP_MOT_DE_PASSE')
  return env
}

const variablesFront = (d: Descripteur): Env => {
  const env: Env = {
    NUXT_API_URL: 'http://api:4000',
    CADRE_URL_PUBLIQUE: lit(d.url),
    ...variablesOidcCommunes(d),
    CADRE_OIDC_CLIENT_ID: lit(d.idp.client_id),
    CADRE_OIDC_CLIENT_SECRET: secretObligatoire('CADRE_OIDC_CLIENT_SECRET'),
    CADRE_OIDC_SCOPES: lit(d.idp.scopes),
    CADRE_SESSION_CLE: secretObligatoire('CADRE_SESSION_CLE'),
  }
  si(env, 'CADRE_SESSION_DUREE', d.session_duree_s)
  return env
}

const variablesMcp = (d: Descripteur): Env => {
  const m = d.offre.mcp
  const env: Env = {
    CADRE_MCP_AUDIENCE: lit(m.audience ?? ''),
    CADRE_MCP_URL: lit(m.url ?? `${d.url.replace(/\/+$/, '')}/mcp`),
    CADRE_EXTENSIONS: lit(d.offre.extensions.join(',')),
    // Même IdP et mêmes groupes que l'API ; l'audience de l'API ne sert qu'à vérifier que celle du MCP en est distincte.
    ...variablesOidcCommunes(d),
    CADRE_OIDC_AUDIENCE: lit(d.idp.audience),
    ...variablesGroupes(d),
  }
  si(env, 'CADRE_MCP_SCOPES', m.scopes)
  si(env, 'CADRE_MCP_ORIGINES', m.origines)
  si(env, 'CADRE_MCP_DEBIT_MAX', m.debit_max)
  si(env, 'CADRE_MCP_DEBIT_FENETRE_S', m.debit_fenetre_s)
  si(env, 'CADRE_MCP_REINDEX_S', m.reindex_s)
  return env
}

/** Étiquettes Traefik d'un routeur : TLS, certificat du résolveur, port du service dans le conteneur. */
const etiquettesTraefik = (nom: string, regle: string, port: number, resolveur: string, priorite?: number): string[] => {
  const base = `traefik.http.routers.${nom}`
  return [
    'traefik.enable=true',
    `traefik.docker.network=${RESEAU_PROXY}`,
    `${base}.rule=${regle}`,
    `${base}.entrypoints=websecure`,
    `${base}.tls=true`,
    `${base}.tls.certresolver=${resolveur}`,
    ...(priorite !== undefined ? [`${base}.priority=${String(priorite)}`] : []),
    `${base}.service=${nom}`,
    `traefik.http.services.${nom}.loadbalancer.server.port=${String(port)}`,
  ]
}

const serviceSeeds = (d: Descripteur, options: OptionsRendu): Record<string, unknown> => {
  const commun = { ...durcissement(), image: image('api', d), restart: jamais(), network_mode: 'none', healthcheck: { disable: true } }
  if (d.donnees_depart === 'aucun') {
    // Production : rien à copier, aucun montage ; le référentiel réel ne reçoit jamais de données fictives.
    return {
      ...commun,
      entrypoint: ['sh', '-c', 'echo "seeds : désactivés (CADRE_SEEDS=0)"'],
      environment: { CADRE_SEEDS: '0' },
    }
  }
  // Le dossier du jeu est une copie de `seeds/` du dépôt (appliquer.sh + referentiel/), posée sur la VM.
  return {
    ...commun,
    entrypoint: ['sh', '/seeds/appliquer.sh', '/seeds/referentiel', '/data/referentiel'],
    environment: { CADRE_SEEDS: '1' },
    volumes: [`${lit(options.racine)}/jeux/${d.donnees_depart}:/seeds:ro`, 'referentiel:/data/referentiel'],
  }
}

const verifierRacine = (racine: string): void => {
  if (!/^\/[A-Za-z0-9_./-]*$/.test(racine) || racine.includes('..')) throw new ErreurRendu('La racine du registre doit être un chemin absolu simple (lettres, chiffres, _ . / -)')
}

/**
 * Rend `compose.yml` (sans aucun secret : seulement des références `${NOM}`) et `.env` (les secrets, à écrire en 0600
 * par l'appelant). Lève `ErreurRendu` si un secret requis manque (les noms seulement sont cités).
 */
export const rendreCompose = (d: Descripteur, secrets: Secrets, options: OptionsRendu): FichiersRendus => {
  verifierRacine(options.racine)
  const manquants = secretsManquants(d, secrets)
  if (manquants.length > 0) throw new ErreurRendu(`Secrets manquants : ${manquants.join(', ')}`)
  const resolveur = options.resolveurTls ?? RESOLVEUR_TLS_PAR_DEFAUT
  const hote = racineDuHote(d)
  const nom = nomProjet(d.code)
  const r = d.ressources
  const mcpActif = d.offre.mcp.actif

  const services: Record<string, unknown> = {
    // Jeu de démonstration copié dans le volume du référentiel au premier démarrage seulement (jamais d'écrasement).
    seeds: serviceSeeds(d, options),
    api: {
      ...durcissement(),
      image: image('api', d),
      environment: variablesApi(d, secrets),
      volumes: ['referentiel:/data/referentiel', 'preparation:/data/preparation', 'traces:/data/traces', 'conversations:/data/conversations'],
      // Sortie nécessaire (IdP, IA, mails) ; aucun port publié : l'api reste injoignable de l'extérieur.
      networks: ['interne', 'public'],
      deploy: limites(r.memoire_api, r.cpu_api),
      depends_on: { 'rendu-python': { condition: 'service_healthy' }, seeds: { condition: 'service_completed_successfully' } },
    },
  }
  if (mcpActif) {
    services['mcp'] = {
      ...durcissement(),
      restart: 'on-failure',
      image: image('mcp', d),
      environment: variablesMcp(d),
      volumes: ['referentiel:/data/referentiel:ro'],
      networks: ['interne', 'public', RESEAU_PROXY],
      labels: etiquettesTraefik(`${nom}-mcp`, `Host(\`${hote}\`) && PathPrefix(\`/mcp\`)`, PORT_MCP, resolveur, 100),
      deploy: limites(r.memoire_mcp, r.cpu_mcp),
      depends_on: { seeds: { condition: 'service_completed_successfully' } },
    }
  }
  services['front'] = {
    ...durcissement(),
    image: image('front', d),
    environment: variablesFront(d),
    // Aucun port publié : le front n'est joignable que par le proxy partagé.
    networks: ['public', 'interne', RESEAU_PROXY],
    labels: etiquettesTraefik(nom, `Host(\`${hote}\`)`, PORT_FRONT, resolveur),
    deploy: limites(r.memoire_front, r.cpu_front),
    depends_on: { api: { condition: 'service_healthy' } },
  }
  services['rendu-python'] = {
    ...durcissement(),
    image: image('rendu', d),
    // Réseau interne seul : le rendu n'a aucune sortie.
    networks: ['interne'],
    ...(d.offre.gabarits_rendu
      ? {
          environment: { CADRE_RENDU_GABARITS: '/gabarits' },
          volumes: [`${lit(options.racine)}/clients/${d.code}/gabarits:/gabarits:ro`],
        }
      : {}),
    deploy: limites(r.memoire_rendu, r.cpu_rendu),
  }

  const compose = {
    services,
    // Pas de `name:` : le nom du projet (`cadre-<code>`) préfixe les volumes et réseaux, d'où l'isolation entre clients.
    volumes: Object.fromEntries(VOLUMES.map((v) => [v, {}])),
    networks: { interne: { internal: true }, public: {}, [RESEAU_PROXY]: { external: true } },
  }
  const entete = [
    `# Stack Cadre du client ${d.code} : rendu par cadre-spawn depuis client.yaml. NE PAS MODIFIER À LA MAIN (écrasé par « appliquer »).`,
    '# Aucun secret ici : les références ${NOM} sont résolues depuis .env (0600).',
    '',
  ].join('\n')
  return { 'compose.yml': entete + stringify(compose, { lineWidth: 0 }), '.env': rendreEnv(d.code, secrets) }
}

/** Valeur de `.env` entre guillemets doubles : `\`, `"` et `$` sont échappés (vérifié avec `docker compose config`). */
const citerEnv = (valeur: string): string => `"${valeur.replace(/[\\"$]/g, (c) => `\\${c}`)}"`

const rendreEnv = (code: string, secrets: Secrets): string => {
  const lignes = [`# Secrets du client ${code} : fichier en 0600, jamais versionné.`, `COMPOSE_PROJECT_NAME=${nomProjet(code)}`]
  for (const [nom, valeur] of Object.entries(secrets)) {
    if (valeur === undefined || valeur === '') continue
    if (/[\r\n\0]/.test(valeur)) throw new ErreurRendu(`Valeur invalide pour ${nom} : une seule ligne est attendue`)
    lignes.push(`${nom}=${citerEnv(valeur)}`)
  }
  return `${lignes.join('\n')}\n`
}
