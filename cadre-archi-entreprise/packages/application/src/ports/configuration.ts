/** Paramètres et secrets, lus au démarrage (variables d'environnement, vault). Asynchrone : un vault l'est. */
export interface Configuration {
  /** Valeur de la clé, ou `undefined` si absente ou vide. */
  lire(cle: string): Promise<string | undefined>
}
