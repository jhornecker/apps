/**
 * Porte vers le serveur en production : le `$fetch` de Nuxt (BFF) et le `fetch` du navigateur pour les flux. `#porte` pointe ici sauf
 * en construction maquette, où elle pointe vers `packages/maquette/src/index.ts` (faux serveur du navigateur).
 */
export const porteFetch = <T>(url: string, options?: { method?: string; body?: unknown; headers?: Record<string, string> }): Promise<T> => $fetch<T>(url, options as never) as Promise<T>
export const porteBrut = (url: string, init: RequestInit): Promise<Response> => fetch(url, init)
/** Aucune réinitialisation en production : le bandeau Maquette n'existe pas. */
export const reinitialiser: (() => void) | undefined = undefined
/** Aucun choix de rôle en production : la session vient de l'IdP. */
export const rolesMaquette: readonly string[] | undefined = undefined
export const roleMaquette: (() => string) | undefined = undefined
export const definirRoleMaquette: ((role: string) => void) | undefined = undefined
/** Aucun choix de personne en production. */
export const personnesMaquette: readonly { id: string; role: string | null }[] | undefined = undefined
export const personneMaquette: (() => string) | undefined = undefined
export const definirPersonneMaquette: ((id: string) => void) | undefined = undefined
