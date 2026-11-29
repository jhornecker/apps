export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  telemetry: false,
  css: ['~/assets/themes/clair.css'],
  app: { head: { htmlAttrs: { lang: 'fr' } } },
  typescript: { strict: true, typeCheck: false },
  runtimeConfig: {
    // Adresse interne de l'API, utilisée uniquement par le BFF (serveur Nuxt).
    apiUrl: 'http://127.0.0.1:4000',
  },
})
