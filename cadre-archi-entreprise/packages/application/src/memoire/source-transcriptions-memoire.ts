import { err, ok, type FournisseurTranscription, type Result } from '@cadre/domaine'
import type { DemandeTranscription, ErreurTranscription, SourceTranscriptions, TranscriptionLue } from '../ports/transcriptions.ts'

/** Source de test : rend la transcription ou l'erreur programmée, garde les demandes reçues. */
export class SourceTranscriptionsMemoire implements SourceTranscriptions {
  readonly demandes: DemandeTranscription[] = []
  constructor(
    readonly fournisseur: FournisseurTranscription,
    public reponse: TranscriptionLue | ErreurTranscription,
  ) {}

  async recuperer(demande: DemandeTranscription): Promise<Result<TranscriptionLue, ErreurTranscription>> {
    this.demandes.push(demande)
    if (demande.fournisseur !== this.fournisseur) return err({ code: 'transcription_refusee' })
    return 'code' in this.reponse ? err(this.reponse) : ok(this.reponse)
  }
}
