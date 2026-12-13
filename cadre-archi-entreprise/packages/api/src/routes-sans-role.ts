/** Sans dépendance (ni Fastify ni Node) : la maquette du navigateur applique le même filtre que le hook de l'API (`serveur.ts`). */
/**
 * Idéation (UX-E17, LLD § 3.1) : seules routes qu'une personne authentifiée SANS rôle peut appeler (`/moi` pour que le front le sache, les lectures et les gestes
 * de tous sur les idées). Chemin exact, sans `..` ni encodage (comme `ROUTES_PUBLIQUES`) ; le droit reste contrôlé dans chaque use case (`AUTHENTIFIES`).
 */
export const COMMANDES_SANS_ROLE = ['deposerIdee', 'modifierIdee', 'joindreDocumentIdee', 'soutenirIdee', 'passerIdee', 'commenterIdee'] as const
const ROUTES_SANS_ROLE: ReadonlySet<string> = new Set(['/moi', '/idees', '/idees/enjeux', '/idees/matcher', '/idees/mes-matchs', ...COMMANDES_SANS_ROLE.map((c) => `/commandes/${c}`)])
const ROUTE_IDEE = /^\/idees\/IDE-\d{3,}(?:\/documents|:(?:soutenir|passer|commenter))?$/
export const routeSansRole = (chemin: string): boolean => ROUTES_SANS_ROLE.has(chemin) || ROUTE_IDEE.test(chemin)
