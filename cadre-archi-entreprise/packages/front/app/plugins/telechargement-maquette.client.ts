import { porteBrut } from '#porte'
import { declencherTelechargement } from '~/utils/telechargement'

declare const __MAQUETTE__: boolean

/**
 * Maquette seulement : un lien de téléchargement (`/api/objects/…/documents?chemin=…`) vise le BFF, qui n'existe pas dans la page statique.
 * Seuls les liens vers les objets sont repris (les autres liens `/api/` suivent leur cours) ; le clic est repris et la pièce jointe est servie par le faux serveur du navigateur, sans changer l'écran.
 */
export default defineNuxtPlugin((nuxtApp) => {
  if (!__MAQUETTE__) return
  const traduire = nuxtApp.vueApp.config.globalProperties.$t as (cle: string) => string
  document.addEventListener('click', (e) => {
    const lien = (e.target as Element | null)?.closest?.('a[href^="/api/objects/"]')
    if (lien === null || lien === undefined) return
    e.preventDefault()
    const url = lien.getAttribute('href') ?? ''
    const echec = (): void => globalThis.alert(traduire('maquette.telechargement.echec'))
    void porteBrut(url, { method: 'GET' } as RequestInit).then(async (r) => {
      if (!r.ok) return echec()
      const nom = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'document'
      declencherTelechargement(nom, r.headers.get('content-type') ?? 'application/octet-stream', new Uint8Array(await r.arrayBuffer()))
    }).catch(echec)
  }, true)
})
