import type { MoiApi } from './objets.types'
import type { TransportApi } from './transport'

/**
 * Client d'API de la session : les rôles de la personne connectée (`GET /moi`). L'état de connexion (`/auth/session`) et la fin de session passent par
 * l'authentification du BFF et non par `/api` : ils restent dans `useSession` (LLD § 3).
 */
export const PREFIXES = ['moi$'] as const

export const creerApiSession = (t: TransportApi) => ({
  lireMoi: (): Promise<MoiApi> => t.lire<MoiApi>('moi'),
  /** À appeler après une déconnexion : le jeton CSRF appartenait à l'ancienne session. */
  oublierSession: (): void => t.oublier(),
})
export type ApiSession = ReturnType<typeof creerApiSession>
export const useApiSession = (): ApiSession => creerApiSession(useApi())
