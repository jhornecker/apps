import type { LIMITES_CHARGEMENT, Result } from '@cadre/domaine'

/** Un fichier lu dans l'archive : chemin du zip (déjà vérifié par `nomEntreeSur`), contenu et SHA-256 en hexadécimal. */
export type FichierArchive = { readonly chemin: string; readonly contenu: Uint8Array; readonly sha256: string }
export type ArchiveLue = { readonly fichiers: readonly FichierArchive[]; readonly octetsDecompresses: number }
export type RefusArchive = { readonly code: 'archive_invalide' | 'archive_dangereuse' | 'trop_gros' }

/** Lecture d'un zip reçu (chargement d'un jeu de données). */
export interface LecteurArchive {
  /** Lit un zip entièrement en mémoire, sous plafonds ; aucun accès disque. Les chemins rendus sont ceux du zip, déjà vérifiés par `nomEntreeSur`. */
  lire(octets: Uint8Array, limites: typeof LIMITES_CHARGEMENT): Promise<Result<ArchiveLue, RefusArchive>>
}
