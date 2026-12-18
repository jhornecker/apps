import { requeteDeCommande } from '../src/chemins.ts'

/**
 * Requête `inject` d'une commande appelée par son nom d'opération (UX-E18-F11) : chemin par ressource, verbe et corps de la table des chemins ;
 * une commande restée sur `/commandes/<nom>` (fichiers, gros volumes) part sur ce chemin. Accepte aussi `/commandes/<nom>` pour les tests qui le disaient.
 */
export const enRequete = (nom: string, corps: unknown): { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; url: string; payload?: object } => {
  if (nom.startsWith('/') && !nom.startsWith('/commandes/')) return { method: 'POST', url: nom, payload: corps as object }
  const r = requeteDeCommande(nom.replace(/^\/?commandes\//, ''), corps)
  return { method: r.methode, url: r.url, ...(r.corps === undefined ? {} : { payload: r.corps as object }) }
}
