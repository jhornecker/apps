/**
 * Clients d'API par domaine (`app/api/<domaine>.ts`) : le seul endroit où un chemin d'API est écrit.
 * Ce dossier n'est PAS le BFF (`server/api/`). Il ne dépend que de types de `utils/` (jamais de composants, pages ni composables,
 * sauf `useApi`), voir la règle depcruise `front-api-feuille` et `tests/socle/gardes-api.test.ts`. LLD : `docs/lld/clients-api-front.md`.
 */

/** Méthodes d'écriture admises par le transport. */
export type MethodeEcriture = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Transport de l'API (BFF) : préfixe `/api/`, jeton CSRF, signalement des routes indisponibles. Rendu par `creerClientApi` / `useApi`. */
export type TransportApi = {
  lire: <T>(chemin: string) => Promise<T>
  ecrire: <T>(chemin: string, methode: MethodeEcriture, corps?: unknown) => Promise<T>
  /** Écriture dont la réponse est lue en flux (SSE) : le jeton CSRF est ajouté, la `Response` est rendue telle quelle. */
  flux: (chemin: string, corps: unknown, signal?: AbortSignal) => Promise<Response>
  /** À appeler après une déconnexion ou un 401 : le jeton CSRF appartenait à l'ancienne session. */
  oublier: () => void
}

/** Port sortant `Porte` : envoyer une requête HTTP et rendre la réponse. Adaptateurs : `utils/porte-reelle.ts` (BFF) et le faux serveur de la maquette (`#porte`). */
export type PorteFetch = <T>(url: string, options?: { method?: string; body?: unknown; headers?: Record<string, string> }) => Promise<T>
export type PorteBrut = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<Response>
export type Porte = { porteFetch: PorteFetch; porteBrut: PorteBrut }
