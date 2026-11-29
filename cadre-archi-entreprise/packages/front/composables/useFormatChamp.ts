import { useI18n } from 'vue-i18n'
import { formaterChamp } from '~/utils/fiches/format'
import type { ChampVue } from '~/utils/fiches/types'

/** Formate un champ de fiche (code traduit, date, nombre) avec la langue courante. */
export const useFormatChamp = () => {
  const { t, te } = useI18n()
  const { date, echeance, nombre } = useFormat()
  return (c: ChampVue): string => formaterChamp(c, { t, te, date, echeance, nombre })
}
