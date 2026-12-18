// Service worker de Cadre : met en cache la COQUILLE seulement (scripts, styles et icônes hachés de la construction).
// Jamais de données : les pages, /api, /auth et tout ce qui n'est pas un fichier haché passent par le réseau, sans cache.
// Chacun ne voit ainsi que ce que le serveur lui accorde (droits appliqués par le serveur, pas par le navigateur).
const CACHE = 'cadre-coquille-v1'
// Poste de développement (localhost) : Vite sert /_nuxt/ sans hachage, un cache de coquille y ressert des fichiers périmés ou du mauvais type
// (thèmes CSS lus comme des modules). Ici le service worker ne sert jamais rien : il vide ses caches, se désinscrit et recharge les pages ouvertes.
const developpement = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname)
const estCoquille = (url) => url.origin === self.location.origin && /\/(_nuxt|assets|icones)\//.test(url.pathname)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  if (developpement) {
    e.waitUntil(
      caches.keys()
        .then((cles) => Promise.all(cles.map((c) => caches.delete(c))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.matchAll({ type: 'window' }))
        .then((fenetres) => fenetres.forEach((f) => f.navigate(f.url))),
    )
    return
  }
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  if (developpement) return
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (!estCoquille(url)) return
  e.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((trouve) => trouve ?? fetch(req).then((rep) => {
        if (rep.ok && rep.type === 'basic') void cache.put(req, rep.clone())
        return rep
      })),
    ),
  )
})
