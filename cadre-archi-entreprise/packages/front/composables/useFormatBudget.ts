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
    /** Écart signé en k€ sans unité (« +150 », « −400 », « 0 ») ; « — » sans valeur (UX-E04-F16). */
    ecartK: (euros: number | null): string =>
      euros === null ? t('budget.exercice_campagnes.frise.sans_base')
        : Math.round(euros / 1_000) === 0 ? formaterK(0, f)
          : t(euros > 0 ? 'budget.exercice_campagnes.signe_plus' : 'budget.exercice_campagnes.signe_moins', { valeur: formaterK(Math.abs(euros), f) }),
    /** Part d'un écart dans sa référence (« +4 % ») ; « — » sans référence. */
    partSignee: (ecart: number | null, reference: number | null): string =>
      ecart === null || reference === null || reference === 0 ? t('budget.exercice_campagnes.frise.sans_base')
        : t(ecart >= 0 ? 'budget.exercice_campagnes.signe_plus' : 'budget.exercice_campagnes.signe_moins', { valeur: n(Math.abs(ecart) / reference, 'pourcentage') }),
    /** Nombre à 0, 1 ou 2 décimales (2 par défaut). */
    formaterNombre: (v: number, decimales = 2): string => formaterNombre(v, f, decimales),
  }
}
