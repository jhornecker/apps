import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { messageErreur } from '~/utils/erreurs'
import type { AccesUtilisateursApi, LecturePersonnesApi, RoleUtilisateur } from '~/utils/utilisateurs'

/**
 * Écran Utilisateurs : lecture et écritures (une à la fois). Rien n'est décidé ici : droits, gestes, compteurs et refus viennent du serveur,
 * qui revalide chaque écriture. Après une écriture réussie, l'écran est relu en entier.
 */
export const useUtilisateurs = () => {
  const { t, te } = useI18n()
  const api = useApi()
  const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
  const lecture = ref<LecturePersonnesApi | undefined>(undefined)
  const envoi = ref(false)
  const erreur = ref('')
  /** Raison de refus de la dernière invitation (`domaine_non_autorise`, `adresse_invalide`, `deja_present`…), pour la poser sous le bon champ. */
  const raison = ref('')

  const charger = async (): Promise<void> => {
    try {
      lecture.value = await api.lire<LecturePersonnesApi>('parametrage/personnes')
      etat.value = 'pret'
    } catch {
      etat.value = 'erreur'
    }
  }

  const traduire = (e: unknown): string => {
    const err = lireErreurApi(e)
    if (err.code === 'personne_refusee' && err.raison !== undefined && te(`utilisateurs.refus.${err.raison}`)) return t(`utilisateurs.refus.${err.raison}`, { client: lecture.value?.client ?? t('utilisateurs.client_defaut') })
    return messageErreur(e, t, te, { generique: 'utilisateurs.erreur.generique' })
  }

  const ecrire = async (appel: () => Promise<unknown>): Promise<boolean> => {
    if (envoi.value) return false
    envoi.value = true
    erreur.value = ''
    raison.value = ''
    try {
      await appel()
      await charger()
      return true
    } catch (e) {
      erreur.value = traduire(e)
      raison.value = lireErreurApi(e).raison ?? ''
      return false
    } finally {
      envoi.value = false
    }
  }

  const inviter = (e: { adresse: string; nom: string; role: RoleUtilisateur }): Promise<boolean> => ecrire(() => api.ecrire('parametrage/personnes', 'POST', e))
  const changerRole = (id: string, role: RoleUtilisateur): Promise<boolean> => ecrire(() => api.ecrire(`parametrage/personnes/${encodeURIComponent(id)}`, 'PATCH', { role }))
  const retirer = (id: string): Promise<boolean> => ecrire(() => api.ecrire(`parametrage/personnes/${encodeURIComponent(id)}`, 'DELETE'))

  return { etat, lecture, envoi, erreur, raison, charger, inviter, changerRole, retirer }
}

/** Annonce de l'onglet : le serveur dit si l'écran existe pour cet utilisateur (annuaire configuré et rôle architecte). Un échec le laisse fermé. */
export const useAccesUtilisateurs = () => {
  const ouvert = ref(false)
  const api = useApi()
  const charger = async (): Promise<void> => {
    try {
      ouvert.value = (await api.lire<AccesUtilisateursApi>('parametrage/personnes/acces')).ouvert
    } catch {
      ouvert.value = false
    }
  }
  return { ouvert, charger }
}
