import { useI18n } from 'vue-i18n'
import { quand, type LignePersonneApi } from '~/utils/utilisateurs'

/** Textes des dates de connexion de l'écran Utilisateurs, par rapport au « maintenant » servi par le serveur. Formats nommés, jamais d'options en dur. */
export const useTextesConnexion = () => {
  const { t, d } = useI18n()

  /** Colonne « Dernière connexion » : « Aujourd'hui, 09:12 », « Hier, 17:40 », « 9 déc. 2026 », « Jamais · invitation envoyée le 8 déc. ». */
  const derniere = (l: LignePersonneApi, maintenant: string): string => {
    if (l.derniereConnexion === null) {
      return l.invitationEnvoyeeLe === null ? t('utilisateurs.connexion.jamais') : t('utilisateurs.connexion.jamais_invitation', { date: d(new Date(l.invitationEnvoyeeLe), 'jourCourt') })
    }
    const q = quand(l.derniereConnexion, maintenant)
    if (q.type === 'aujourdhui') return t('utilisateurs.connexion.aujourdhui', { heure: d(q.date, 'heureSeule') })
    if (q.type === 'hier') return t('utilisateurs.connexion.hier', { heure: d(q.date, 'heureSeule') })
    return t('utilisateurs.connexion.date', { date: d(q.date, 'jourCourtAnnee') })
  }

  /** Compte à traiter : « Première connexion hier, 14:05 », « … il y a 3 jours », « … le 2 déc. 2026 ». */
  const premiere = (l: LignePersonneApi, maintenant: string): string => {
    if (l.derniereConnexion === null) return t('utilisateurs.a_traiter.jamais')
    const q = quand(l.derniereConnexion, maintenant)
    if (q.type === 'aujourdhui') return t('utilisateurs.a_traiter.premiere_aujourdhui', { heure: d(q.date, 'heureSeule') })
    if (q.type === 'hier') return t('utilisateurs.a_traiter.premiere_hier', { heure: d(q.date, 'heureSeule') })
    if (q.type === 'jours') return t('utilisateurs.a_traiter.premiere_jours', { n: q.jours })
    return t('utilisateurs.a_traiter.premiere_le', { date: d(q.date, 'jourCourtAnnee') })
  }
  return { derniere, premiere }
}
