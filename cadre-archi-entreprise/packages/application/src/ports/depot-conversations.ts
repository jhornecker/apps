import type { Conversation, FichierId, Instant } from '@cadre/domaine'

/**
 * Stockage des conversations : **par utilisateur**, hors de l'index des objets, jamais partagées. Une conversation d'un autre
 * utilisateur, absente ou corrompue est la même chose pour l'appelant : `undefined`.
 */
export interface DepotConversations {
  /** Crée une conversation vide et lui alloue son ID. */
  creer(proprietaire: string, maintenant: Instant): Promise<Conversation>
  lire(proprietaire: string, id: string): Promise<Conversation | undefined>
  /** Écriture atomique ; remplace la conversation du même propriétaire et du même ID. */
  ecrire(conversation: Conversation): Promise<void>
  /** Conversations lisibles du propriétaire (une conversation corrompue n'y figure pas). */
  lister(proprietaire: string): Promise<readonly Conversation[]>
  /** Supprime la conversation et ses fichiers ; `false` si elle n'existe pas ou n'est pas à lui. */
  supprimer(proprietaire: string, id: string): Promise<boolean>
  /** Supprime les conversations (toutes) dont la dernière modification est antérieure à `avant` ; rend leur nombre. */
  purger(avant: Instant): Promise<number>
  ecrireFichier(proprietaire: string, id: string, fichier: FichierId, octets: Uint8Array): Promise<void>
  lireFichier(proprietaire: string, id: string, fichier: FichierId): Promise<Uint8Array | undefined>
  /** Efface les octets d'un fichier de la conversation (UX-E13-L6 § 22) ; sans effet si le fichier ou la conversation est absent ou n'est pas à lui. */
  supprimerFichier(proprietaire: string, id: string, fichier: FichierId): Promise<void>
}

/** Source d'aléa (jetons de proposition) : un port, car l'application n'importe pas `node:crypto`. */
export interface Aleatoire {
  /** Jeton hexadécimal de `octets` octets (donc `2 × octets` caractères). */
  jeton(octets: number): string
}
