import { Scalar, stringify } from 'yaml'
import type { Descripteur } from './descripteur.ts'
import { secretsManquants, type NomSecret, type Secrets } from './secrets.ts'
import {
  estRefSecret,
  PORT_API,
  PORT_FRONT,
  PORT_MCP,
  PORT_RENDU,
  variablesApi,
  variablesFront,
  variablesMcp,
  variablesRendu,
  type Adresses,
  type EnvAbstrait,
} from './variables.ts'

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
export { PORT_FRONT, PORT_MCP }

export type OptionsRendu = {
  /** Racine du registre sur la VM (chemin absolu) : jeux de démonstration, gabarits du client. */
  readonly racine: string
  /** Nom du résolveur de certificats du proxy (voir `proxy.ts`). */
  readonly resolveurTls?: string
  /** URL du hub appelée par l'API du client (CADRE_HUB_URL) ; absente : variables du hub non rendues. */
  readonly urlHub?: string
  /** Domaines de l'opérateur admis chez tous les clients (CADRE_DOMAINES_OPERATEUR). */
  readonly domainesOperateur?: readonly string[]
  /** Verrou du chargement d'un jeu de données (CADRE_CHARGEMENT) ; absent : inactif. */
  readonly chargement?: 'actif' | 'inactif'
  /**
   * Secret que le CDN (CloudFront) ajoute à chaque requête vers l'origine (CADRE_PROXY_ENTETE_SECRET) : Traefik ne route
   * que les requêtes qui portent l'en-tête `X-Cadre-Origine` avec cette valeur ; les autres reçoivent 404. Absent : aucun contrôle.
   */
  readonly enteteOrigine?: string
  /**
   * Données des clients sur le disque du registre (CADRE_VOLUMES=registre) : chaque volume est un montage du dossier
   * `<racine>/clients/<code>/donnees/<volume>` (disque de données séparé, rattachable à une autre VM ou à Kubernetes).
   * Absent : volumes nommés de Docker (`/var/lib/docker`).
   */
  readonly volumesSurRegistre?: boolean
}

/** Dossier hôte d'un volume du client quand les données sont sur le registre. */
export const dossierVolume = (racine: string, code: string, volume: (typeof VOLUMES)[number]): string => `${racine}/clients/${code}/donnees/${volume}`

/** En-tête posé par le CDN devant la VM (voir `OptionsRendu.enteteOrigine`). */
export const ENTETE_ORIGINE = 'X-Cadre-Origine'
/** Secret de l'en-tête d'origine : 32 à 256 caractères sûrs (ni espace, ni accent grave, ni `$`). */
export const MOTIF_SECRET_ORIGINE = /^[A-Za-z0-9_-]{32,256}$/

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

/** Convertit les variables neutres en valeurs Compose : `$` doublé, secrets en références `${NOM}` du `.env`. */
const versCompose = (abstrait: EnvAbstrait): Env =>
  Object.fromEntries(
    Object.entries(abstrait).map(([nom, v]) => [nom, estRefSecret(v) ? (v.obligatoire ? secretObligatoire(v.secret) : secretFacultatif(v.secret)) : lit(v)]),
  )

/** Services Compose : noms de service (`api`, `rendu-python`) comme adresses internes. */
const ADRESSES: Adresses = { api: `http://api:${String(PORT_API)}`, rendu: `http://rendu-python:${String(PORT_RENDU)}` }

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
  if (options.enteteOrigine !== undefined && !MOTIF_SECRET_ORIGINE.test(options.enteteOrigine))
    throw new ErreurRendu('CADRE_PROXY_ENTETE_SECRET : 32 à 256 caractères parmi lettres, chiffres, « - » et « _ »')
  /** Règle Traefik d'un routeur, restreinte au CDN quand un secret d'origine est réglé (valeur lue dans `.env`, jamais dans compose.yml). */
  const viaCdn = (regle: string): string =>
    options.enteteOrigine === undefined ? regle : `(${regle}) && Header(\`${ENTETE_ORIGINE}\`, \`\${CADRE_ENTETE_ORIGINE:?CADRE_ENTETE_ORIGINE manque dans .env}\`)`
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
      environment: versCompose(variablesApi(d, secrets, ADRESSES, options.urlHub !== undefined ? { url: options.urlHub } : undefined, options.domainesOperateur, options.chargement)),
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
      environment: versCompose(variablesMcp(d)),
      volumes: ['referentiel:/data/referentiel:ro'],
      networks: ['interne', 'public', RESEAU_PROXY],
      // Métadonnées OAuth (RFC 9728) servies par le MCP : sans elles, Claude, Copilot & co ne trouvent pas l'IdP.
      labels: etiquettesTraefik(`${nom}-mcp`, viaCdn(`Host(\`${hote}\`) && (PathPrefix(\`/mcp\`) || PathPrefix(\`/.well-known/oauth-protected-resource\`))`), PORT_MCP, resolveur, 100),
      deploy: limites(r.memoire_mcp, r.cpu_mcp),
      depends_on: { seeds: { condition: 'service_completed_successfully' } },
    }
  }
  services['front'] = {
    ...durcissement(),
    image: image('front', d),
    environment: versCompose(variablesFront(d, ADRESSES)),
    // Aucun port publié : le front n'est joignable que par le proxy partagé.
    networks: ['public', 'interne', RESEAU_PROXY],
    labels: etiquettesTraefik(nom, viaCdn(`Host(\`${hote}\`)`), PORT_FRONT, resolveur),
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
          environment: versCompose(variablesRendu(d)),
          volumes: [`${lit(options.racine)}/clients/${d.code}/gabarits:/gabarits:ro`],
        }
      : {}),
    deploy: limites(r.memoire_rendu, r.cpu_rendu),
  }

  const compose = {
    services,
    // Pas de `name:` : le nom du projet (`cadre-<code>`) préfixe les volumes et réseaux, d'où l'isolation entre clients.
    volumes: Object.fromEntries(
      VOLUMES.map((v) => [
        v,
        options.volumesSurRegistre === true ? { driver: 'local', driver_opts: { type: 'none', o: 'bind', device: lit(dossierVolume(options.racine, d.code, v)) } } : {},
      ]),
    ),
    networks: { interne: { internal: true }, public: {}, [RESEAU_PROXY]: { external: true } },
  }
  const entete = [
    `# Stack Cadre du client ${d.code} : rendu par cadre-spawn depuis client.yaml. NE PAS MODIFIER À LA MAIN (écrasé par « appliquer »).`,
    '# Aucun secret ici : les références ${NOM} sont résolues depuis .env (0600).',
    '',
  ].join('\n')
  return { 'compose.yml': entete + stringify(compose, { lineWidth: 0 }), '.env': rendreEnv(d.code, secrets, options.enteteOrigine) }
}

/** Valeur de `.env` entre guillemets doubles : `\`, `"` et `$` sont échappés (vérifié avec `docker compose config`). */
const citerEnv = (valeur: string): string => `"${valeur.replace(/[\\"$]/g, (c) => `\\${c}`)}"`

const rendreEnv = (code: string, secrets: Secrets, enteteOrigine: string | undefined): string => {
  const lignes = [`# Secrets du client ${code} : fichier en 0600, jamais versionné.`, `COMPOSE_PROJECT_NAME=${nomProjet(code)}`]
  if (enteteOrigine !== undefined) lignes.push(`CADRE_ENTETE_ORIGINE=${citerEnv(enteteOrigine)}`)
  for (const [nom, valeur] of Object.entries(secrets)) {
    if (valeur === undefined || valeur === '') continue
    if (/[\r\n\0]/.test(valeur)) throw new ErreurRendu(`Valeur invalide pour ${nom} : une seule ligne est attendue`)
    lignes.push(`${nom}=${citerEnv(valeur)}`)
  }
  return `${lignes.join('\n')}\n`
}
