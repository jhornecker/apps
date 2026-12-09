import { porteBrut } from '#porte'
import { declencherTelechargement } from '~/utils/telechargement'

declare const __MAQUETTE__: boolean

/**
 * Maquette seulement : un lien de téléchargement (`/api/objets/…/documents?chemin=…`) vise le BFF, qui n'existe pas dans la page statique.
 * Le clic est repris et la pièce jointe est servie par le faux serveur du navigateur, sans changer l'écran.
 */
export default defineNuxtPlugin(() => {
  if (!__MAQUETTE__) return
  document.addEventListener('click', (e) => {
    const lien = (e.target as Element | null)?.closest?.('a[href^="/api/"]')
    if (lien === null || lien === undefined) return
    e.preventDefault()
    const url = lien.getAttribute('href') ?? ''
    void porteBrut(url, { method: 'GET' } as RequestInit).then(async (r) => {
      if (!r.ok) return
      const nom = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'document'
      declencherTelechargement(nom, r.headers.get('content-type') ?? 'application/octet-stream', new Uint8Array(await r.arrayBuffer()))
    })
  }, true)
})
