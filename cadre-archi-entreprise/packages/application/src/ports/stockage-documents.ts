import type { ObjetId } from '@cadre/domaine'

/** Fichiers joints aux objets, hors de toute racine web. Le nom stocké est régénéré par l'adaptateur. */
export interface StockageDocuments {
  /** Dépose le contenu et retourne le chemin relatif `documents/<ID>/<nom régénéré><extension>`. */
  deposer(id: ObjetId, extension: string, contenu: Uint8Array): Promise<string>
  /** Contenu d'un chemin retourné par `deposer` ; `undefined` s'il n'existe plus. */
  lire(chemin: string): Promise<Uint8Array | undefined>
}
