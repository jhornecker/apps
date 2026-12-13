import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { SignalEcran } from '~/utils/notation'

/**
 * Texte d'un signal « à revoir » (UX-E10-L4, audit M3) : « fin de support Java 11 dans 4 mois ». Technologie, fin et mois viennent du
 * serveur ; le front ne découpe aucune référence et ne compte rien.
 */
export const useSignalRevue = () => {
  const { t } = useI18n()
  const { date } = useFormat()
  const texteSignal = (s: SignalEcran): string => {
    const objet = s.objet ?? t('notation.revue.signal.objet_application')
    if (s.motif === 'fin_support') {
      if (s.dansMois !== null) return t('notation.revue.signal.fin_support', { objet, n: s.dansMois }, s.dansMois)
      return s.fin === null ? t('notation.revue.signal.fin_support_atteinte', { objet }) : t('notation.revue.signal.fin_support_passee', { objet, fin: date(s.fin) })
    }
    return t(`notation.revue.signal.${s.motif}`, { ref: s.ref ?? '', objet, le: date(s.le) })
  }
  return { texteSignal }
}
