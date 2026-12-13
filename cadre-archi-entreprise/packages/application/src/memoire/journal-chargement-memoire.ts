import type { JournalChargement, TraceChargement } from '../ports/journal-chargement.ts'

/** Journal de chargement pour les tests et la maquette : garde les traces en mémoire. */
export class JournalChargementMemoire implements JournalChargement {
  readonly traces: TraceChargement[] = []
  trace(t: TraceChargement): void {
    this.traces.push(t)
  }
}
