import { cibleDeconnexion } from '~/utils/session'

export type Role = 'architecte' | 'decideur' | 'porteur' | 'lecteur'
type EtatSession = { chargee: boolean; connecte: boolean; nom: string | null; roles: readonly string[] }

/** Utilisateur courant et rôles, pour afficher la barre haute et masquer ce qui n'est pas permis (le contrôle reste dans les use cases). */
export const useSession = () => {
  const etat = useState<EtatSession>('session', () => ({ chargee: false, connecte: false, nom: null, roles: [] }))
  const api = useApi()
  const charger = async (): Promise<void> => {
    try {
      const s = await $fetch<{ connecte: boolean; utilisateur?: { nom: string } }>('/auth/session')
      if (!s.connecte) {
        etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
        return
      }
      const moi = await api.lire<{ roles: readonly string[] }>('moi').catch(() => ({ roles: [] as readonly string[] }))
      etat.value = { chargee: true, connecte: true, nom: s.utilisateur?.nom ?? null, roles: moi.roles }
    } catch {
      etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    }
  }
  /** Termine la session ici (jeton CSRF du BFF), puis chez l'IdP si le BFF l'indique. */
  const deconnecter = async (): Promise<void> => {
    let cible = '/'
    try {
      const { csrf } = await $fetch<{ csrf?: string }>('/auth/session')
      const r = await $fetch<unknown>('/auth/deconnexion', { method: 'POST', headers: csrf === undefined ? {} : { 'x-csrf-token': csrf } })
      cible = cibleDeconnexion(r)
    } catch {
      // Session déjà perdue ou BFF injoignable : on repart de l'accueil, qui relance la connexion.
    }
    api.oublier()
    etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    await navigateTo(cible, { external: true })
  }
  const aRole = (...roles: Role[]): boolean => roles.some((r) => etat.value.roles.includes(r))
  return { etat, charger, deconnecter, aRole }
}
