/**
 * Les commandes du catalogue d'API que l'assistant peut proposer (UX-E18-F08). Le port est rempli par l'API, qui seule connaît le catalogue :
 * nom connu et permis, schéma d'entrée de la route, effets déclarés hors du dépôt d'objets.
 */
export type ValidationEntreeCommande = { readonly ok: true; readonly entree: Record<string, unknown> } | { readonly ok: false; readonly chemin: string; readonly code: string }

export interface CommandesCatalogue {
  /** La commande existe au catalogue et peut être proposée par l'assistant (même réponse pour « inconnue » et « jamais proposable »). */
  propose(nom: string): boolean
  /** Valide l'entrée par le schéma de la route (le même que l'appel direct). */
  valider(nom: string, brut: unknown): ValidationEntreeCommande
  /** Phrases des effets hors du dépôt d'objets (notification, appel au modèle, fichier) : vide si la commande est simulable. */
  effets(nom: string): readonly string[]
  /** Phrase qui dit ce que fait la commande, pour la carte. */
  resume(nom: string): string
}
