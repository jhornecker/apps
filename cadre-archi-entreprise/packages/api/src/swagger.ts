import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { catalogueDe } from './catalogue.ts'
import { ErreurDemarrage } from './configuration.ts'
import { genererOpenApi } from './openapi.ts'

// UX-E18-F04 : Swagger UI sert uniquement en local (développement). Jamais en production : `main.ts` refuse de démarrer.
// Les routes de documentation ne sont pas des routes métier : elles ne sont pas dans le catalogue.

export const PREFIXE_SWAGGER = '/catalogue'
/** Les ressources statiques viennent du paquet `swagger-ui-dist` (dev). */
const FICHIERS: Readonly<Record<string, { readonly nom: string; readonly type: string }>> = {
  'swagger-ui.css': { nom: 'swagger-ui.css', type: 'text/css; charset=utf-8' },
  'swagger-ui-bundle.js': { nom: 'swagger-ui-bundle.js', type: 'text/javascript; charset=utf-8' },
  'swagger-ui-standalone-preset.js': { nom: 'swagger-ui-standalone-preset.js', type: 'text/javascript; charset=utf-8' },
}
const CSP_SWAGGER = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'"

const PAGE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Catalogue d'API Cadre (local)</title>
<link rel="stylesheet" href="${PREFIXE_SWAGGER}/swagger-ui.css"></head>
<body><div id="swagger-ui"></div>
<script src="${PREFIXE_SWAGGER}/swagger-ui-bundle.js"></script>
<script src="${PREFIXE_SWAGGER}/swagger-ui-standalone-preset.js"></script>
<script src="${PREFIXE_SWAGGER}/init.js"></script></body></html>`
const INIT = `window.ui = SwaggerUIBundle({ url: '${PREFIXE_SWAGGER}/openapi.json', dom_id: '#swagger-ui', presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset], layout: 'StandaloneLayout' })`

/** `CADRE_SWAGGER=actif` allume la documentation ; refusé en production (échec au démarrage, pas de repli silencieux). */
export const swaggerDemande = (env: Readonly<Record<string, string | undefined>>): boolean => {
  if (env['CADRE_SWAGGER'] !== 'actif') return false
  if (env['NODE_ENV'] === 'production') throw new ErreurDemarrage('CADRE_SWAGGER=actif est refusé en production : la documentation interactive sert en local seulement')
  return true
}

/** Les seuls chemins servis par la documentation : le reste de `/catalogue/…` (ex. `/catalogue/types/:type`) est une route métier, avec jeton et catalogue. */
const CHEMINS_SWAGGER: ReadonlySet<string> = new Set([PREFIXE_SWAGGER, `${PREFIXE_SWAGGER}/`, `${PREFIXE_SWAGGER}/init.js`, `${PREFIXE_SWAGGER}/openapi.json`, ...Object.keys(FICHIERS).map((f) => `${PREFIXE_SWAGGER}/${f}`)])
export const estRouteSwagger = (chemin: string): boolean => CHEMINS_SWAGGER.has(chemin)

/** Enregistre la documentation interactive. À appeler APRÈS toutes les routes métier : le document est généré à la première demande. */
export const enregistrerSwagger = (serveur: FastifyInstance): void => {
  const dossier = (): string => join(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json'), '..')
  let document: string | undefined
  const repondre = (reponse: { header: (k: string, v: string) => unknown; send: (c: string) => unknown }, type: string, corps: string) => {
    reponse.header('content-type', type)
    reponse.header('content-security-policy', CSP_SWAGGER)
    return reponse.send(corps)
  }
  serveur.get(PREFIXE_SWAGGER, async (_r, rep) => repondre(rep, 'text/html; charset=utf-8', PAGE))
  serveur.get(`${PREFIXE_SWAGGER}/`, async (_r, rep) => repondre(rep, 'text/html; charset=utf-8', PAGE))
  serveur.get(`${PREFIXE_SWAGGER}/init.js`, async (_r, rep) => repondre(rep, 'text/javascript; charset=utf-8', INIT))
  serveur.get(`${PREFIXE_SWAGGER}/openapi.json`, async (_r, rep) => {
    document ??= JSON.stringify(genererOpenApi(catalogueDe(serveur)))
    return repondre(rep, 'application/json; charset=utf-8', document)
  })
  for (const [nom, f] of Object.entries(FICHIERS)) {
    serveur.get(`${PREFIXE_SWAGGER}/${nom}`, async (_r, rep) => repondre(rep, f.type, readFileSync(join(dossier(), f.nom), 'utf8')))
  }
}
