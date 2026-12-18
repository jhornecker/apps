import { fileURLToPath } from 'node:url'

/**
 * Mode maquette (CADRE_MAQUETTE=1, commande `build:maquette` seulement) : le même front, sans serveur. Les trois portes vers le serveur
 * (`useApi`, `useSession`, `chat-session`) passent par `#porte`, résolue à la construction vers le faux serveur du navigateur ; la
 * construction de production résout `#porte` vers le vrai `$fetch` et ne contient rien de la maquette.
 */
const maquette = process.env['CADRE_MAQUETTE'] === '1'
/** PWA : manifeste, couleur de barre et icônes (chemins relatifs dans la maquette, qui se sert sur n'importe quel sous-chemin). */
const racine = maquette ? './' : '/'
const tetePwa = {
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
    { name: 'theme-color', content: '#2f5be7' },
    { name: 'mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-title', content: 'Cadre' },
  ],
  link: [
    { rel: 'manifest' as const, href: `${racine}manifest.webmanifest`, crossorigin: 'use-credentials' as const },
    { rel: 'apple-touch-icon' as const, href: `${racine}icones/apple-touch-icon.png` },
    { rel: 'icon' as const, type: 'image/png', href: `${racine}icones/icone-192.png` },
  ],
}

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  telemetry: false,
  // Nuxt 4 émet par défaut une carte d'import en ligne (`<script type="importmap">`) que la CSP stricte (sans `unsafe-inline`) bloque : l'application
  // ne se monterait pas. Désactivée, l'entrée est chargée par son chemin haché, comme en Nuxt 3 ; la CSP reste inchangée.
  experimental: { entryImportMap: false },
  alias: { '#porte': maquette ? fileURLToPath(new URL('../maquette/src/index.ts', import.meta.url)) : fileURLToPath(new URL('./app/utils/porte-reelle.ts', import.meta.url)) },
  // `__MAQUETTE__` : constante de construction, `false` en production (le bandeau disparaît du paquet). `allowedHosts` : serveur de développement seulement (jamais en production), accepte les noms Tailscale (`*.ts.net`) pour tester depuis un téléphone via `tailscale serve`.
  vite: { define: { __MAQUETTE__: JSON.stringify(maquette) }, server: { allowedHosts: ['.ts.net'] }, ...(maquette ? { base: './' } : {}) },
  ...(maquette
    ? {
        // Site statique : une seule page HTML servie avec ses fichiers par chemins relatifs, routeur en mode hash, aucun serveur ni redirection.
        ssr: false,
        buildDir: '.nuxt-maquette',
        // Aucun code serveur (BFF) dans la maquette : le dossier `server/` n'est pas lu.
        serverDir: '.sans-serveur',
        app: { baseURL: './', buildAssetsDir: 'assets/', head: { htmlAttrs: { lang: 'fr' }, ...tetePwa } },
        router: { options: { hashMode: true } },
        routeRules: {},
        nitro: { output: { dir: '.output-maquette', publicDir: '.output-maquette/public' }, prerender: { crawlLinks: false, routes: [] } },
      }
    : {}),
  // Composants du socle utilisables sans préfixe de dossier : <Pill>, <IdLink>…
  components: [{ path: '~/components/socle', pathPrefix: false }, { path: '~/components/fiches', pathPrefix: false }, { path: '~/components/chat', pathPrefix: false }, '~/components'],
  css: ['~/assets/cartes-tables.css', '~/assets/wizard-porte.css', '~/assets/themes/clair.css', '~/assets/themes/ardoise.css', '~/assets/themes/sombre.css', '~/assets/themes/chaud.css'],
  ...(maquette ? {} : {
    app: { head: { htmlAttrs: { lang: 'fr' }, ...tetePwa } },
    // Anciennes adresses des rubriques renommées par le registre des décisions (L4-E07).
    routeRules: { '/adr': { redirect: '/decisions' }, '/revues': { redirect: '/instances' } },
  }),
  typescript: { strict: true, typeCheck: false },
  runtimeConfig: {
    // Adresse interne de l'API, utilisée uniquement par le BFF (serveur Nuxt).
    apiUrl: 'http://127.0.0.1:4000',
    // Taille maximale d'une pièce jointe (octets), alignée sur CADRE_DOCUMENTS_TAILLE_MAX de l'API : plafond du corps relayé pour le dépôt.
    documentsTailleMax: 20 * 1024 * 1024,
    // Taille maximale d'un classeur d'import (octets), alignée sur CADRE_IMPORT_TAILLE_MAX de l'API.
    importTailleMax: 10 * 1024 * 1024,
    // Délai maximal d'une requête relayée à l'API (ms) ; les commandes (POST /commandes/*) peuvent appeler l'assistant : délai plus long.
    // Surchargeables par NUXT_DELAI_API_MS et NUXT_DELAI_COMMANDES_MS. Le délai des commandes doit rester supérieur à CADRE_ASSISTANT_DELAI_MS.
    delaiApiMs: 30_000,
    delaiCommandesMs: 300_000,
    // Flux du chat assistant (POST /api/chat/messages) : durée maximale d'un tour complet (plusieurs tours de modèle et outils), surchargeable par NUXT_DELAI_CHAT_MS.
    delaiChatMs: 600_000,
  },
})
