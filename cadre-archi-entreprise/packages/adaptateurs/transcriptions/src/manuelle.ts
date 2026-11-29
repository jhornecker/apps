import { err, ok, type Result } from '@cadre/domaine'
import { lireTranscriptionTexte, nettoyer, type DemandeTranscription, type ErreurTranscription, type SourceTranscriptions, type TranscriptionLue } from '@cadre/application'
import { refusee } from './http.ts'

export const TAILLE_MAX_DEPOT = 5 * 1024 * 1024

/**
 * Dépôt manuel d'un fichier `.vtt`, `.txt` ou `.md` (UTF-8). Le nom n'est qu'une étiquette : il n'est jamais utilisé comme
 * chemin, aucun fichier n'est écrit. Binaire, trop gros, hors liste ou illisible : refusé.
 */
export class TranscriptionsManuelle implements SourceTranscriptions {
  readonly fournisseur = 'manuel'

  async recuperer(demande: DemandeTranscription): Promise<Result<TranscriptionLue, ErreurTranscription>> {
    if (demande.fournisseur !== 'manuel') return refusee()
    const { nom, octets } = demande.fichier
    if (!/\.(vtt|txt|md)$/i.test(nom)) return err({ code: 'import_refuse', raison: 'format' })
    if (octets.byteLength === 0) return err({ code: 'import_refuse', raison: 'illisible' })
    if (octets.byteLength > TAILLE_MAX_DEPOT) return err({ code: 'import_refuse', raison: 'taille' })
    if (octets.includes(0)) return err({ code: 'import_refuse', raison: 'format' })
    let texte: string
    try {
      texte = new TextDecoder('utf-8', { fatal: true }).decode(octets)
    } catch {
      return err({ code: 'import_refuse', raison: 'format' })
    }
    const lu = lireTranscriptionTexte(texte)
    if (!lu.ok) return lu.erreur.code === 'import_refuse' ? err(lu.erreur) : refusee()
    const etiquette = nettoyer(nom.split(/[\\/]/).pop() ?? '').slice(0, 180)
    return ok({ reference: `fichier:${etiquette}`, ...lu.valeur })
  }
}
