import { useI18n } from 'vue-i18n'
import { dateIsoVersDate, lireEcheance } from '~/utils/dates'

export type FormatDate = 'court' | 'long' | 'mois' | 'jourSemaine' | 'jourSemaineCourt' | 'jourNumero' | 'jourMoisLong'
export type FormatNombre = 'entier' | 'decimal' | 'montant' | 'pourcentage'

/** Formatage des dates et nombres par Intl, selon la langue courante. Valeur illisible : rendue telle quelle. */
export const useFormat = () => {
  const { d, n, t } = useI18n()

  const date = (iso: string | null | undefined, format: FormatDate = 'court'): string => {
    if (!iso) return ''
    const valeur = dateIsoVersDate(iso)
    return valeur ? d(valeur, format) : iso
  }

  const nombre = (valeur: number | null | undefined, format: FormatNombre = 'entier'): string =>
    valeur === null || valeur === undefined || Number.isNaN(valeur) ? '' : n(valeur, format)

  const echeance = (valeur: string | number | null | undefined): string => {
    if (valeur === null || valeur === undefined || valeur === '') return ''
    const lue = lireEcheance(valeur)
    if (!lue) return String(valeur)
    switch (lue.nature) {
      case 'annee':
        return String(lue.annee)
      case 'trimestre':
        return t('format.echeance_trimestre', { trimestre: lue.trimestre, annee: lue.annee })
      case 'jour':
        return d(lue.date, 'court')
    }
  }

  return { date, nombre, echeance }
}
