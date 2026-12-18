import { computed, reactive } from 'vue'
import { PROFILS, profilDeRoles, ROLES_DU_PROFIL, type ProfilMenu } from '~/utils/menu-profil'

/**
 * « Voir en tant que » (front seulement, 18 décembre 2026) : l'admin choisit un profil, le front montre le menu, les pages et les onglets de ce profil.
 * Les données et les droits restent ceux du serveur (ceux de l'admin) tant que les droits serveur ne sont pas posés : le bandeau le dit.
 * Application sans rendu serveur (`ssr: false`) : un état de module, propre à l'onglet, gardé dans `sessionStorage` (fermer l'onglet termine la vue).
 */
const CLE = 'cadre_vue_en_tant_que'

const lire = (): ProfilMenu | null => {
  try {
    const v = globalThis.sessionStorage?.getItem(CLE) ?? null
    return (PROFILS as readonly string[]).includes(v ?? '') ? (v as ProfilMenu) : null
  } catch {
    return null
  }
}
const ecrire = (v: ProfilMenu | null): void => {
  try {
    if (v === null) globalThis.sessionStorage?.removeItem(CLE)
    else globalThis.sessionStorage?.setItem(CLE, v)
  } catch {
    // Stockage indisponible (navigation privée) : la vue dure jusqu'au rechargement.
  }
}

const etat = reactive<{ roles: readonly string[]; vue: ProfilMenu | null }>({ roles: [], vue: lire() })

/** Profil réel, tiré des rôles de la session. */
export const profilReel = computed<ProfilMenu>(() => profilDeRoles(etat.roles))
/** Seul l'admin peut voir en tant qu'un autre profil. */
export const peutVoirEnTantQue = computed(() => profilReel.value === 'admin')
/** Profil vu : celui choisi par l'admin, sinon le profil réel. Une vue posée par quelqu'un qui n'est pas admin est ignorée. */
export const profilVu = computed<ProfilMenu | null>(() => (peutVoirEnTantQue.value && etat.vue !== null && etat.vue !== 'admin' ? etat.vue : null))
export const profilEffectif = computed<ProfilMenu>(() => profilVu.value ?? profilReel.value)
/** Rôles que le front utilise pour masquer un bouton : ceux du profil vu, sinon ceux de la session. */
export const rolesEffectifs = computed<readonly string[]>(() => (profilVu.value === null ? etat.roles : ROLES_DU_PROFIL[profilVu.value]))

/** Appelé par la session à chaque lecture des rôles. */
export const noterRolesSession = (roles: readonly string[]): void => {
  etat.roles = roles
}
export const voirEnTantQue = (profil: ProfilMenu): void => {
  if (!peutVoirEnTantQue.value) return
  etat.vue = profil === 'admin' ? null : profil
  ecrire(etat.vue)
}
export const revenirAMoi = (): void => {
  etat.vue = null
  ecrire(null)
}
