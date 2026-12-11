import { sansMepVide, type Objet } from '@cadre/domaine'

/** cyrb53 : hachage 53 bits non cryptographique, sans dépendance (l'application n'importe pas Node). Détection de changement, pas de sécurité. */
const cyrb53 = (texte: string): string => {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)
}

/** Hachage d'un texte (détection de changement). */
export const empreinteTexte = (texte: string): string => cyrb53(texte)

/** Contenu de l'objet sans ce que pose le serveur à chaque écriture (`modifieLe`, `modifiePar`). */
/** Les champs des mises en production vides en sont absents (comme dans le fichier) : l'empreinte d'un objet d'avant ne change pas. */
export const contenuStable = (objet: Objet): string => JSON.stringify(sansMepVide({ ...objet, modifieLe: '', modifiePar: '' }))

/**
 * Empreinte du **contenu** d'un objet : rendue par `LireFiche`, renvoyée à `ModifierObjet`, qui refuse (`conflit_modification`)
 * si l'objet a changé depuis. Exacte, contrairement à la date de modification (granularité du jour).
 */
export const empreinteObjet = (objet: Objet): string => cyrb53(contenuStable(objet))
