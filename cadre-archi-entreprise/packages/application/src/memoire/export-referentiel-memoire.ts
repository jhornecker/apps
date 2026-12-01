import { construireManifeste, cheminExportValide, ok, err, type Result } from '@cadre/domaine'
import type { ArchiveExport, ErreurExport, ExportReferentiel, FichierExport, InstantaneExport } from '../ports/export-referentiel.ts'
import type { JournalExport, TraceExport } from '../ports/journal-export.ts'

/** Export pour les tests : les fichiers sont fournis, l'« archive » concatène les chemins (les empreintes sont factices). */
export class ExportReferentielMemoire implements ExportReferentiel {
  fichiers: FichierExport[] = []
  /** Quand `true`, `instantane` répond `volume`. */
  trop = false
  /** Rendu de `instantane` appelé : sert à vérifier l'ordre (verrou, puis archivage). */
  readonly appels: string[] = []
  /** Tâche exécutée pendant l'instantané (pour tester le verrou d'écriture). */
  pendant: (() => Promise<void>) | undefined

  async instantane(): Promise<Result<InstantaneExport, ErreurExport>> {
    this.appels.push('instantane')
    if (this.pendant !== undefined) await this.pendant()
    if (this.trop) return err({ code: 'volume' })
    const valides = this.fichiers.filter((f) => cheminExportValide(f.chemin))
    return ok({ fichiers: valides, ignores: this.fichiers.length - valides.length })
  }

  async archiver(instantane: InstantaneExport, meta: { genereLe: string; generePar: string }): Promise<ArchiveExport> {
    this.appels.push('archiver')
    const manifeste = construireManifeste({
      ...meta,
      ignores: instantane.ignores,
      fichiers: instantane.fichiers.map((f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: '0'.repeat(64) })),
    })
    return { contenu: Uint8Array.from(instantane.fichiers.map((f) => f.chemin).join('\n'), (c) => (c.codePointAt(0) as number) & 0xff), manifeste }
  }
}

export class JournalExportMemoire implements JournalExport {
  readonly traces: TraceExport[] = []
  exporte(trace: TraceExport): void {
    this.traces.push(trace)
  }
}
