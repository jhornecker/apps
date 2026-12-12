import { stringify } from 'yaml'
import { RESEAU_PROXY, RESOLVEUR_TLS_PAR_DEFAUT } from './rendu-compose.ts'

/**
 * Proxy partagé (LLD § 2.2, Q4) : Traefik, seul service qui publie des ports (80/443). Il route par nom d'hôte vers le front
 * de chaque client (étiquettes posées par `rendreCompose`) et obtient les certificats Let's Encrypt (challenge HTTP-01).
 */

export const PROJET_PROXY = 'cadre-proxy'
export const IMAGE_TRAEFIK = 'traefik:v3.6'

export type OptionsProxy = {
  /** Adresse de contact ACME (Let's Encrypt). */
  readonly emailAcme: string
  readonly resolveurTls?: string
  readonly image?: string
  /**
   * Défi ACME : `http` (HTTP-01 sur le port 80, défaut) ou `route53` (DNS-01 par Route 53, pour une VM derrière CloudFront
   * dont le port 80 n'est pas joignable par Let's Encrypt). Route 53 : droits lus par le SDK AWS (rôle IAM de l'instance,
   * IMDSv2 avec une limite de sauts de 2 pour un conteneur), jamais de clé dans ce fichier.
   */
  readonly defiAcme?: 'http' | 'route53'
  /** Zone hébergée Route 53 (`Z…`), facultative : sinon déduite du nom. */
  readonly zoneRoute53?: string
  /**
   * Derrière un CDN (CADRE_PROXY_ENTETE_SECRET réglé) : reprendre `X-Forwarded-*` du CDN (la VM n'accepte que lui, groupe de
   * sécurité) et exiger l'en-tête d'origine sur la route du hub. Le secret n'est jamais écrit ici : il passe par le `.env`
   * du proxy (0600) et la variable CADRE_ENTETE_ORIGINE du conteneur.
   */
  readonly derriereCdn?: boolean
  /** Hub publié par le proxy (CADRE_HUB_HOTE_PUBLIC) : nom public et port du hub sur la VM (il tourne hors Docker). */
  readonly hub?: { readonly hote: string; readonly port: number }
}

/** Dossier des routes dynamiques (fichier) de Traefik, à côté du compose du proxy ; monté en lecture seule. */
export const DOSSIER_ROUTES = 'routes'
export const FICHIER_ROUTE_HUB = 'hub.yml'

const MOTIF_HOTE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

/**
 * Route du hub (fournisseur « fichier » de Traefik) : le hub tourne sur la VM, hors Docker ; Traefik le joint par
 * `host.docker.internal` (passerelle de l'hôte). Le hub doit donc écouter sur cette passerelle (CADRE_HUB_HOTE=172.17.0.1).
 * L'en-tête d'origine est lu par Traefik dans son environnement (gabarit `env`), jamais écrit dans le fichier.
 */
export const rendreRouteHub = (options: OptionsProxy): string | undefined => {
  if (options.hub === undefined) return undefined
  if (!MOTIF_HOTE.test(options.hub.hote)) throw new ErreurProxy('CADRE_HUB_HOTE_PUBLIC : nom de domaine attendu (ex. hub.cadre.exemple.fr)')
  if (!Number.isInteger(options.hub.port) || options.hub.port < 1 || options.hub.port > 65535) throw new ErreurProxy('Port du hub invalide')
  const hote = `Host(\`${options.hub.hote}\`)`
  const regle = options.derriereCdn === true ? `${hote} && Header(\`X-Cadre-Origine\`, \`{{ env "CADRE_ENTETE_ORIGINE" }}\`)` : hote
  const routes = {
    http: {
      routers: {
        hub: { rule: regle, entryPoints: ['websecure'], service: 'hub', tls: { certResolver: options.resolveurTls ?? RESOLVEUR_TLS_PAR_DEFAUT } },
      },
      services: { hub: { loadBalancer: { servers: [{ url: `http://host.docker.internal:${String(options.hub.port)}` }] } } },
    },
  }
  return ['# Route du hub, rendue par « cadre-spawn proxy ». Aucun secret ici (en-tête lu dans l\'environnement de Traefik).', '', stringify(routes, { lineWidth: 0 })].join('\n')
}

export class ErreurProxy extends Error {}

const MOTIF_ZONE = /^Z[A-Z0-9]{1,31}$/

const MOTIF_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/

export const rendreProxy = (options: OptionsProxy): string => {
  if (!MOTIF_EMAIL.test(options.emailAcme)) throw new ErreurProxy('Adresse de contact ACME invalide')
  const r = options.resolveurTls ?? RESOLVEUR_TLS_PAR_DEFAUT
  if (options.zoneRoute53 !== undefined && !MOTIF_ZONE.test(options.zoneRoute53)) throw new ErreurProxy('Zone Route 53 invalide (Z… attendu)')
  const route53 = options.defiAcme === 'route53'
  const defi = route53
    ? [`--certificatesresolvers.${r}.acme.dnschallenge=true`, `--certificatesresolvers.${r}.acme.dnschallenge.provider=route53`]
    : [`--certificatesresolvers.${r}.acme.httpchallenge.entrypoint=web`]
  const compose = {
    services: {
      traefik: {
        image: options.image ?? IMAGE_TRAEFIK,
        restart: 'unless-stopped',
        read_only: true,
        // Root dans le conteneur : seul l'accès aux ports < 1024 est rendu.
        cap_drop: ['ALL'],
        cap_add: ['NET_BIND_SERVICE'],
        security_opt: ['no-new-privileges:true'],
        command: [
          '--providers.docker=true',
          '--providers.docker.exposedbydefault=false',
          `--providers.docker.network=${RESEAU_PROXY}`,
          '--entrypoints.web.address=:80',
          '--entrypoints.web.http.redirections.entrypoint.to=websecure',
          '--entrypoints.web.http.redirections.entrypoint.scheme=https',
          '--entrypoints.websecure.address=:443',
          `--certificatesresolvers.${r}.acme.email=${options.emailAcme}`,
          `--certificatesresolvers.${r}.acme.storage=/letsencrypt/acme.json`,
          ...defi,
          ...(options.derriereCdn === true ? ['--entrypoints.websecure.forwardedheaders.insecure=true'] : []),
          ...(options.hub !== undefined ? ['--providers.file.directory=/etc/traefik/routes', '--providers.file.watch=true'] : []),
          '--ping=true',
          '--api=false',
          '--log.level=INFO',
        ],
        ...(route53 && options.zoneRoute53 !== undefined ? { environment: { AWS_HOSTED_ZONE_ID: options.zoneRoute53 } } : {}),
        ...(options.derriereCdn === true ? { env_file: [{ path: '.env', required: true }] } : {}),
        ...(options.hub !== undefined ? { extra_hosts: ['host.docker.internal:host-gateway'] } : {}),
        ports: ['80:80', '443:443'],
        volumes: [
          '/var/run/docker.sock:/var/run/docker.sock:ro',
          'letsencrypt:/letsencrypt',
          ...(options.hub !== undefined ? [`./${DOSSIER_ROUTES}:/etc/traefik/routes:ro`] : []),
        ],
        networks: [RESEAU_PROXY],
        healthcheck: { test: ['CMD', 'traefik', 'healthcheck', '--ping'], interval: '30s', timeout: '3s', retries: 3 },
      },
    },
    volumes: { letsencrypt: {} },
    // Nom fixe : les stacks clients le rejoignent comme réseau externe.
    networks: { [RESEAU_PROXY]: { name: RESEAU_PROXY } },
  }
  const entete = [
    '# Proxy partagé Cadre (Traefik) : rendu par « cadre-spawn proxy ». Seul service qui publie des ports.',
    '# Le socket Docker est monté en lecture seule, ce qui n\'empêche pas l\'API Docker d\'être pleinement interrogeable : ne rien exposer d\'autre sur ce service.',
    '',
  ].join('\n')
  return entete + stringify(compose, { lineWidth: 0 })
}
