import { CHEMINS_COMMANDES } from './genere/chemins-commandes'
import type { MethodeEcriture } from './transport'

/**
 * Chemin par ressource d'une commande (UX-E18-F11, F13) : les clients écrivent `commandes/<nom>` ; le transport l'envoie sur le chemin du catalogue
 * (`PATCH lots/{lot}`, `POST decisions/{id}/decider`…). Les valeurs du chemin sortent du corps (le serveur les y remet) ; une commande absente de la table
 * du catalogue reste sur `commandes/<nom>` (dépôts de fichiers, jeux de données, entrées en union).
 */
export type EcritureResolue = { readonly chemin: string; readonly methode: MethodeEcriture; readonly corps: unknown }

const PREFIXE = 'commandes/'

export const resoudreCommande = (chemin: string, methode: MethodeEcriture, corps: unknown): EcritureResolue => {
  if (methode !== 'POST' || !chemin.startsWith(PREFIXE)) return { chemin, methode, corps }
  const cible = CHEMINS_COMMANDES[chemin.slice(PREFIXE.length)]
  if (cible === undefined) return { chemin, methode, corps }
  const entree: Record<string, unknown> = typeof corps === 'object' && corps !== null ? (corps as Record<string, unknown>) : {}
  const utilises = new Set<string>()
  let manque = false
  const url = cible[1].replaceAll(/\{([A-Za-z_]+)\}/g, (_m, nom: string) => {
    const v = entree[nom]
    utilises.add(nom)
    if (typeof v !== 'string' && typeof v !== 'number') manque = true
    return encodeURIComponent(String(v ?? ''))
  })
  // Une valeur de chemin absente ne se devine pas : l'ancien chemin rend la même erreur de validation que le serveur.
  if (manque) return { chemin, methode, corps }
  return { chemin: url, methode: cible[0], corps: cible[0] === 'DELETE' ? undefined : Object.fromEntries(Object.entries(entree).filter(([k]) => !utilises.has(k))) }
}
