/** Trace d'un export : qui, quand, combien. Jamais de contenu, de nom de fichier ni de chemin. */
export type TraceExport = {
  /** `referentiel` : archive complète du référentiel ; `liste` : export d'une liste filtrée (xlsx ou csv) ; `avant_chargement` : sauvegarde rendue avant le remplacement du référentiel. */
  readonly nature: 'referentiel' | 'liste' | 'avant_chargement'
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
