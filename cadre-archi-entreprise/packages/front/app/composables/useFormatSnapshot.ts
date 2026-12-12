import { useI18n } from 'vue-i18n'
import type { ResumeSnapshotApi } from '~/utils/budget'

/**
 * Affichage d'un snapshot : son nom (celui d'un snapshot automatique est composé par l'écran : « Auto — avant restauration de « … » du
 * 06/01 », V4-8), sa date et son âge. Tout vient du résumé servi par l'API ; aucun libellé en dur.
 */
export const useFormatSnapshot = () => {
  const { t, d } = useI18n()
  /** Instant de la prise, date et heure selon la langue (« 08/01/2027 18:42 »). */
  const quand = (s: Pick<ResumeSnapshotApi, 'horodatage'>): string => d(new Date(s.horodatage), 'heure')
  const nom = (s: Pick<ResumeSnapshotApi, 'nom' | 'nature' | 'horodatage'>): string =>
    s.nature === 'avant_restauration' ? t('budget.snapshot.nom_auto', { nom: s.nom, date: d(new Date(s.horodatage), 'jourMois') }) : s.nature === 'cloture_exercice' ? t('budget.snapshot.nom_cloture', { nom: s.nom }) : s.nom
  const age = (jours: number): string => t('budget.snapshot.age', { n: jours }, jours)
  return { quand, nom, age }
}
