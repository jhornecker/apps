import { err, ok, type Result } from '@cadre/domaine'
import { sha256Hex } from '../commandes/jeu-donnees/sha256.ts'
import type { ArchiveLue, LecteurArchive, RefusArchive } from '../ports/lecteur-archive.ts'

/** Lecteur d'archive pour les tests : rend les fichiers fournis (avec leur vrai SHA-256) ou un refus, sans lire le zip reçu. */
export class LecteurArchiveMemoire implements LecteurArchive {
  fichiers: { chemin: string; contenu: Uint8Array }[] = []
  /** Quand il est renseigné, `lire` refuse l'archive avec ce code. */
  refus: RefusArchive['code'] | undefined
  appels = 0

  async lire(): Promise<Result<ArchiveLue, RefusArchive>> {
    this.appels += 1
    if (this.refus !== undefined) return err({ code: this.refus })
    const fichiers = await Promise.all(this.fichiers.map(async (f) => ({ ...f, sha256: await sha256Hex(f.contenu) })))
    return ok({ fichiers, octetsDecompresses: fichiers.reduce((s, f) => s + f.contenu.length, 0) })
  }
}
