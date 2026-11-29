import { err, ok, type Result } from '@cadre/domaine'
import type { Assistant, DemandeAssistant, ErreurAssistant, JournalIa, ReponseAssistant, TraceAppelIa } from '../ports/assistant.ts'

/** Assistant de test : rend des réponses programmées, garde les demandes reçues. Sans réponse programmée : indisponible. */
export class AssistantFactice implements Assistant {
  readonly demandes: DemandeAssistant[] = []
  private readonly reponses: Result<string, ErreurAssistant>[]

  constructor(
    reponses: readonly (string | ErreurAssistant)[] = [],
    readonly actif = true,
  ) {
    this.reponses = reponses.map((r) => (typeof r === 'string' ? ok(r) : err(r)))
  }

  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    this.demandes.push(demande)
    const r = this.reponses.shift() ?? err<ErreurAssistant>({ code: 'assistant_indisponible' })
    return r.ok ? ok({ contenu: r.valeur, modele: 'modele-test', versionPrompt: '1', jetonsEntree: 100, jetonsSortie: 50 }) : r
  }
}

export class JournalIaMemoire implements JournalIa {
  readonly traces: TraceAppelIa[] = []
  async tracer(trace: TraceAppelIa): Promise<void> {
    this.traces.push(trace)
  }
}
