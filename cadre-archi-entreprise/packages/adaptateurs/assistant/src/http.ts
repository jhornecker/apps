import { err, ok, type Result } from '@cadre/domaine'
import type { ErreurAssistant } from '@cadre/application'

export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: 'error' }) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>

/** Extraction d'une grande carte : plusieurs minutes possibles. Doit rester inférieur au délai des commandes du BFF (300 s). */
export const DELAI_DEFAUT_MS = 240_000

type ReponseJson = { json(): Promise<unknown> }

/** Raison annoncée par le fournisseur (type et message court d'erreur), pour le journal seulement : jamais renvoyée à l'écran. */
const raisonFournisseur = async (reponse: ReponseJson): Promise<string | undefined> => {
  try {
    const corpsErreur = (await reponse.json()) as { error?: { type?: unknown; message?: unknown } }
    const { type, message } = corpsErreur.error ?? {}
    if (typeof type !== 'string' && typeof message !== 'string') return undefined
    return `${typeof type === 'string' ? type : ''} ${typeof message === 'string' ? message : ''}`.trim().slice(0, 200)
  } catch {
    return undefined
  }
}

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
  if (!reponse.ok) {
    const raison = await raisonFournisseur(reponse)
    return err({ code: 'assistant_erreur', statut: reponse.status, ...(raison === undefined ? {} : { raison }) })
  }
  try {
    return ok(await reponse.json())
  } catch {
    return err({ code: 'assistant_erreur', statut: reponse.status, raison: 'reponse_illisible' })
  }
}
