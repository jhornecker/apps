/** Trace d'un export : qui, quand, combien. Jamais de contenu, de nom de fichier ni de chemin. */
export type TraceExport = {
  readonly utilisateur: string
  readonly instant: string
  readonly octets: number
  readonly fichiers: number
  readonly objets: number
}

/** Journal des exports complets (RG-TRV-02). */
export interface JournalExport {
  exporte(trace: TraceExport): void
}
