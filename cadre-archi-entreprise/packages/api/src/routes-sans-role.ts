/** Sans dépendance (ni Fastify ni Node) : la maquette du navigateur applique le même filtre que le hook de l'API (`serveur.ts`). */
/**
 * Idéation (UX-E17, LLD § 3.1) : seules routes qu'une personne authentifiée SANS rôle peut appeler (`/me` pour que le front le sache, les lectures et les gestes
 * de tous sur les idées). Chemin exact, sans `..` ni encodage (comme `ROUTES_PUBLIQUES`) ; le droit reste contrôlé dans chaque use case (`AUTHENTIFIES`).
 * La méthode compte : `/ideas/IDE-001` est ouvert en lecture seulement (le même chemin en `DELETE` est `supprimerIdee`, réservé aux architectes), et les gestes
 * (`/soutenir`, `/passer`, `/commenter`, chemins par ressource UX-E18-F11) comme les anciennes commandes ne s'ouvrent qu'en `POST`.
 */
export const COMMANDES_SANS_ROLE = ['deposerIdee', 'modifierIdee', 'joindreDocumentIdee', 'soutenirIdee', 'passerIdee', 'commenterIdee'] as const
const LECTURES_SANS_ROLE: ReadonlySet<string> = new Set(['/me', '/ideas', '/ideas/stakes', '/ideas/matcher', '/ideas/my-matches', '/ideas/similar'])
const ECRITURES_SANS_ROLE: ReadonlySet<string> = new Set(COMMANDES_SANS_ROLE.map((c) => `/commandes/${c}`))
const LECTURE_IDEE = /^\/ideas\/IDE-\d{3,}(?:\/documents|\/similar)?$/
const GESTE_IDEE = /^\/ideas\/IDE-\d{3,}\/(?:support|pass|comment)$/
export const routeSansRole = (methode: string, chemin: string): boolean => {
  const m = methode.toUpperCase()
  if (m === 'GET' || m === 'HEAD') return LECTURES_SANS_ROLE.has(chemin) || LECTURE_IDEE.test(chemin)
  if (m === 'POST') return ECRITURES_SANS_ROLE.has(chemin) || GESTE_IDEE.test(chemin)
  return false
}
