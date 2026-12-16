/**
 * PWA : enregistre le service worker de la coquille (voir `public/sw.js` : aucun cache de données). Sans effet là où les service workers
 * sont indisponibles (aperçu dans un cadre isolé, navigation privée) : l'application reste utilisable telle quelle.
 */
export default defineNuxtPlugin(() => {
  if (!('serviceWorker' in navigator)) return
  // En développement (Vite sert /_nuxt/ sans hachage), un cache de coquille servirait des fichiers périmés ou du mauvais type :
  // on ne l'enregistre jamais, et on retire celui d'une session précédente ainsi que son cache.
  if (import.meta.dev) {
    void navigator.serviceWorker.getRegistrations().then(async (regs) => {
      if (!regs.length) return
      await Promise.all(regs.map((r) => r.unregister()))
      if ('caches' in window) await Promise.all((await caches.keys()).filter((c) => c.startsWith('cadre-coquille')).map((c) => caches.delete(c)))
      location.reload()
    }).catch(() => undefined)
    return
  }
  const base = useRuntimeConfig().app.baseURL
  const enregistrer = (): void => {
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => undefined)
  }
  // Le plugin peut s'exécuter après l'évènement `load` : on enregistre tout de suite si la page est déjà chargée.
  if (document.readyState === 'complete') enregistrer()
  else window.addEventListener('load', enregistrer)
})
