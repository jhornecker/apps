import type { Manifeste, Result } from '@cadre/domaine'

/** Un fichier du référentiel, par son chemin relatif à la racine (jamais fourni par l'utilisateur). */
export type FichierExport = { readonly chemin: string; readonly contenu: Uint8Array }

/** Instantané lu sur le disque : fichiers retenus et nombre de fichiers écartés pour un nom hors de l'alphabet admis. */
export type InstantaneExport = { readonly fichiers: readonly FichierExport[]; readonly ignores: number }

/** `volume` : le contenu dépasse le plafond que l'archive en mémoire peut porter. */
export type ErreurExport = { readonly code: 'volume' }

export type ArchiveExport = { readonly contenu: Uint8Array; readonly manifeste: Manifeste }

/**
 * Export complet du référentiel (L4-E06-F01). Deux temps, pour ne bloquer l'écriture que le temps de lire le disque :
 * `instantane` lit les fichiers en mémoire (appelé sous le verrou d'écriture), `archiver` compresse et calcule les empreintes (hors verrou).
 */
export interface ExportReferentiel {
  instantane(): Promise<Result<InstantaneExport, ErreurExport>>
  archiver(instantane: InstantaneExport, meta: { readonly genereLe: string; readonly generePar: string }): Promise<ArchiveExport>
}
