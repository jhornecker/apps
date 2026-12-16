/**
 * PWA : enregistre le service worker de la coquille (voir `public/sw.js` : aucun cache de données). Sans effet là où les service workers
 * sont indisponibles (aperçu dans un cadre isolé, navigation privée) : l'application reste utilisable telle quelle.
 */
export default defineNuxtPlugin(() => {
  if (!('serviceWorker' in navigator)) return
  const base = useRuntimeConfig().app.baseURL
  const enregistrer = (): void => {
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => undefined)
  }
  // Le plugin peut s'exécuter après l'évènement `load` : on enregistre tout de suite si la page est déjà chargée.
  if (document.readyState === 'complete') enregistrer()
  else window.addEventListener('load', enregistrer)
})
