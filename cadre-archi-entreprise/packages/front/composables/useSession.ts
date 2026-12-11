import type { Role } from '~/utils/actions'
import { porteFetch } from '#porte'
import { terminerSession } from '~/utils/session'

/** Refus de l'API pour une personne bien connectée : aucun rôle Cadre, ou adresse hors des domaines du client. */
export type RefusAcces = 'aucun_role' | 'domaine_non_autorise'
type EtatSession = { chargee: boolean; connecte: boolean; nom: string | null; roles: readonly string[]; refus?: RefusAcces }

const lireRefus = (e: unknown): RefusAcces | undefined => {
  const x = e as { statusCode?: number; status?: number; data?: { erreur?: unknown } } | null
  const code = x?.data?.erreur
  return (x?.statusCode ?? x?.status) === 403 && (code === 'aucun_role' || code === 'domaine_non_autorise') ? code : undefined
}

/** Utilisateur courant et rôles, pour afficher la barre haute et masquer ce qui n'est pas permis (le contrôle reste dans les use cases). */
export const useSession = () => {
  const etat = useState<EtatSession>('session', () => ({ chargee: false, connecte: false, nom: null, roles: [] }))
  const api = useApi()
  const charger = async (): Promise<void> => {
    try {
      const s = await porteFetch<{ connecte: boolean; utilisateur?: { nom: string } }>('/auth/session')
      if (!s.connecte) {
        etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
        return
      }
      let refus: RefusAcces | undefined
      const moi = await api.lire<{ roles: readonly string[] }>('moi').catch((e: unknown) => {
        refus = lireRefus(e)
        return { roles: [] as readonly string[] }
      })
      etat.value = { chargee: true, connecte: true, nom: s.utilisateur?.nom ?? null, roles: moi.roles, ...(refus !== undefined ? { refus } : {}) }
    } catch {
      etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    }
  }
  /** Termine la session (BFF, puis IdP si indiqué). Relance l'erreur si la session n'a pas pu être terminée : l'état reste inchangé. */
  const deconnecter = async (): Promise<void> => {
    const { cible } = await terminerSession(porteFetch as never)
    api.oublier()
    etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    await navigateTo(cible, { external: true })
  }
  const aRole = (...roles: Role[]): boolean => roles.some((r) => etat.value.roles.includes(r))
  return { etat, charger, deconnecter, aRole }
}
