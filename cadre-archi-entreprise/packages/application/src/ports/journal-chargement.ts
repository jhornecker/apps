import type { CategorieExport, CodeRejet, Instant, RaisonChargementRefuse } from '@cadre/domaine'

/** Trace d'un chargement : effectifs et codes seulement. Jamais le nom du zip, un chemin, un ID ni un contenu. */
export type TraceChargement = {
  readonly etape: 'analyse' | 'charge' | 'refus'
  readonly utilisateur: string
  readonly instant: Instant
  readonly octets: number
  /** SHA-256 de l'archive reçue (hexadécimal). */
  readonly sha256: string
  readonly avant: Readonly<Record<CategorieExport, number>> | null
  readonly apres: Readonly<Record<CategorieExport, number>> | null
  readonly rejets: Readonly<Partial<Record<CodeRejet, number>>>
  readonly raison: RaisonChargementRefuse | null
  readonly sauvegarde: boolean
  readonly dureeMs: number
}

export interface JournalChargement {
  trace(t: TraceChargement): void
}
