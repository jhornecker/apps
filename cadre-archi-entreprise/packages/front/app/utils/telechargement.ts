/** Octets depuis du base64 (le fichier d'un export part dans la réponse de l'API, jamais stocké). */
export const octetsDepuisBase64 = (base64: string): Uint8Array => Uint8Array.from(atob(base64), (c) => c.codePointAt(0) as number)

/**
 * Fait télécharger un fichier par le navigateur : un lien temporaire sur un objet local, révoqué aussitôt. Aucun appel réseau, aucun
 * stockage ; le type est celui que l'API annonce.
 */
export const declencherTelechargement = (nom: string, type: string, octets: Uint8Array): void => {
  const url = URL.createObjectURL(new Blob([octets as BlobPart], { type }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  lien.rel = 'noopener'
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  // Libération différée : révoquer aussitôt annule le téléchargement dans certains navigateurs.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
