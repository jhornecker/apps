import type { Role } from '~/utils/actions'
import { porteFetch } from '#porte'
import { useApiSession } from '~/api/session'
import { terminerSession } from '~/utils/session'
import { noterRolesSession, profilEffectif, profilReel, profilVu, peutVoirEnTantQue, revenirAMoi, rolesEffectifs, voirEnTantQue } from '~/utils/vue-en-tant-que'

/** Refus de l'API pour une personne bien connectée : aucun rôle Cadre, ou adresse hors des domaines du client. */
export type RefusAcces = 'aucun_role' | 'domaine_non_autorise'
/** `sansRole` : le serveur a répondu et la personne n'a aucun rôle (elle n'a que l'idéation, UX-E17) ; une lecture échouée ne vaut pas « sans rôle ». */
type EtatSession = { chargee: boolean; connecte: boolean; nom: string | null; roles: readonly string[]; refus?: RefusAcces; sansRole?: boolean }

const lireRefus = (e: unknown): RefusAcces | undefined => {
  const x = e as { statusCode?: number; status?: number; data?: { erreur?: unknown } } | null
  const code = x?.data?.erreur
  return (x?.statusCode ?? x?.status) === 403 && (code === 'aucun_role' || code === 'domaine_non_autorise') ? code : undefined
}

/** Utilisateur courant et rôles, pour afficher la barre haute et masquer ce qui n'est pas permis (le contrôle reste dans les use cases). */
export const useSession = () => {
  const etat = useState<EtatSession>('session', () => ({ chargee: false, connecte: false, nom: null, roles: [] }))
  const api = useApiSession()
  // Les rôles lus alimentent le profil (réel, puis vu « en tant que » par l'admin).
  noterRolesSession(etat.value.roles)
  const charger = async (): Promise<void> => {
    try {
      const s = await porteFetch<{ connecte: boolean; utilisateur?: { nom: string } }>('/auth/session')
      if (!s.connecte) {
        etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
        return
      }
      let refus: RefusAcces | undefined
      const moi = await api.lireMoi().then((r) => ({ ...r, lu: true }), (e: unknown) => {
        refus = lireRefus(e)
        return { roles: [] as readonly string[], lu: false }
      })
      etat.value = { chargee: true, connecte: true, nom: s.utilisateur?.nom ?? null, roles: moi.roles, sansRole: moi.lu && moi.roles.length === 0, ...(refus !== undefined ? { refus } : {}) }
      noterRolesSession(moi.roles)
    } catch {
      etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    }
  }
  /** Termine la session (BFF, puis IdP si indiqué). Relance l'erreur si la session n'a pas pu être terminée : l'état reste inchangé. */
  const deconnecter = async (): Promise<void> => {
    const { cible } = await terminerSession(porteFetch as never)
    api.oublierSession()
    etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    noterRolesSession([])
    revenirAMoi()
    await navigateTo(cible, { external: true })
  }
  /** Masquage d'un bouton par rôle : sous « Voir en tant que », ce sont les rôles du profil vu (le serveur garde les droits de l'admin). */
  const aRole = (...roles: Role[]): boolean => roles.some((r) => rolesEffectifs.value.includes(r))
  return { etat, charger, deconnecter, aRole, profil: profilEffectif, profilReel, profilVu, peutVoirEnTantQue, voirEnTantQue, revenirAMoi }
}
