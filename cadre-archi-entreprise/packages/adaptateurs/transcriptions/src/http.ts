import { err, ok, type Result } from '@cadre/domaine'
import type { ErreurTranscription } from '@cadre/application'

/** Taille maximale d'une réponse lue (octets) : une transcription est une donnée non fiable, donc bornée. */
export const REPONSE_MAX = 12_000_000

export const indisponible = (): Result<never, ErreurTranscription> => err({ code: 'transcription_indisponible' })
export const refusee = (): Result<never, ErreurTranscription> => err({ code: 'transcription_refusee' })

/** Statut HTTP d'un service distant → erreur neutre. 400 : demande refusée ; 404 : introuvable ; le reste : service ou droits indisponibles. */
export const erreurDeStatut = (statut: number): Result<never, ErreurTranscription> => {
  if (statut === 400) return refusee()
  if (statut === 404) return err({ code: 'transcription_introuvable' })
  return indisponible()
}

/** Lit le corps texte avec un plafond (en-tête puis longueur réelle). Jamais le corps d'une erreur n'est relu ni exposé. */
export const lireTexteBorne = async (reponse: Response): Promise<Result<string, ErreurTranscription>> => {
  const annonce = Number(reponse.headers.get('content-length') ?? '0')
  if (annonce > REPONSE_MAX) return err({ code: 'import_refuse', raison: 'taille' })
  const texte = await reponse.text()
  return texte.length > REPONSE_MAX ? err({ code: 'import_refuse', raison: 'taille' }) : ok(texte)
}
