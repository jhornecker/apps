import { useI18n } from 'vue-i18n'
import { ecartBuild, formaterK, formaterMontant, formaterMontantK, formaterNombre, type Formateur } from '~/utils/budget'

/**
 * Montants et nombres de l'extension Budget, formatés par vue-i18n (`n()` et formats nommés de `i18n/options.ts`), unités dans la locale
 * (`budget.format.*`) : aucun format ni aucune unité en dur dans le code.
 */
export const useFormatBudget = () => {
  const { n, t } = useI18n()
  const f: Formateur = { n: (v, format) => n(v, format), t: (cle, parametres) => t(cle, parametres ?? {}) }
  return {
    /** « 2,21 M€ », « 895 k€ », « 850 € ». */
    formaterMontant: (euros: number): string => formaterMontant(euros, f),
    /** Nombre de k€ seul (l'unité est dans l'en-tête du tableau) : « 1 250 ». */
    formaterK: (euros: number): string => formaterK(euros, f),
    /** Toujours en k€, unité comprise : « 1 250 k€ ». */
    formaterMontantK: (euros: number): string => formaterMontantK(euros, f),
    /** Écart du build de la campagne, signé, en k€ avec unité (« −390 k€ ») ; « — » sans écart. */
    ecartBuild: (avant: number, apres: number): string => ecartBuild(avant, apres, f),
    /** Nombre à 0, 1 ou 2 décimales (2 par défaut). */
    formaterNombre: (v: number, decimales = 2): string => formaterNombre(v, f, decimales),
  }
}
