export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  telemetry: false,
  // Composants du socle utilisables sans préfixe de dossier : <Pill>, <IdLink>…
  components: [{ path: '~/components/socle', pathPrefix: false }, { path: '~/components/fiches', pathPrefix: false }, { path: '~/components/chat', pathPrefix: false }, '~/components'],
  css: ['~/assets/themes/clair.css', '~/assets/themes/ardoise.css', '~/assets/themes/sombre.css', '~/assets/themes/chaud.css'],
  app: { head: { htmlAttrs: { lang: 'fr' } } },
  // Anciennes adresses des rubriques renommées par le registre des décisions (L4-E07).
  routeRules: { '/adr': { redirect: '/decisions' }, '/revues': { redirect: '/instances' } },
  typescript: { strict: true, typeCheck: false },
  // Serveur de développement seulement (jamais en production) : accepte les noms Tailscale (`*.ts.net`) pour tester depuis un téléphone via `tailscale serve`.
  vite: { server: { allowedHosts: ['.ts.net'] } },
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
