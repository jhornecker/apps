import { err, ok, type Result } from '@cadre/domaine'
import type { ErreurAssistant } from '@cadre/application'

export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: 'error' }) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>

export const DELAI_DEFAUT_MS = 60_000

/**
 * POST JSON avec délai maximal. Aucune erreur ne porte l'URL, les en-têtes ni le corps (la clé n'en sort jamais) :
 * réseau ou délai → indisponible ; 429 → quota ; tout autre refus → erreur avec le seul statut HTTP.
 */
export const posterJson = async (
  fetcher: Fetch,
  url: string,
  entetes: Record<string, string>,
  corps: unknown,
  delaiMs: number,
): Promise<Result<unknown, ErreurAssistant>> => {
  let reponse
  try {
    reponse = await fetcher(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...entetes },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(delaiMs),
      // Une redirection ne doit jamais emporter la clé vers un autre hôte (ni viser une cible interne).
      redirect: 'error',
    })
  } catch {
    return err({ code: 'assistant_indisponible' })
  }
  if (reponse.status === 429) return err({ code: 'quota_atteint' })
  if (!reponse.ok) return err({ code: 'assistant_erreur', statut: reponse.status })
  try {
    return ok(await reponse.json())
  } catch {
    return err({ code: 'assistant_erreur', statut: reponse.status })
  }
}
