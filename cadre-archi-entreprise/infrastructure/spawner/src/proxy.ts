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
}

export class ErreurProxy extends Error {}

const MOTIF_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/

export const rendreProxy = (options: OptionsProxy): string => {
  if (!MOTIF_EMAIL.test(options.emailAcme)) throw new ErreurProxy('Adresse de contact ACME invalide')
  const r = options.resolveurTls ?? RESOLVEUR_TLS_PAR_DEFAUT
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
          `--certificatesresolvers.${r}.acme.httpchallenge.entrypoint=web`,
          '--ping=true',
          '--api=false',
          '--log.level=INFO',
        ],
        ports: ['80:80', '443:443'],
        volumes: ['/var/run/docker.sock:/var/run/docker.sock:ro', 'letsencrypt:/letsencrypt'],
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
