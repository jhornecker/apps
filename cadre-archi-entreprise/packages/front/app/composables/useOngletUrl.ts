import { computed, watch, type Ref, type WritableComputedRef } from 'vue'
import { ongletAncien, ongletDeUrl } from '~/utils/fiches/onglets'

/**
 * Onglet courant de la fiche, lié à `?onglet=` (UX-E19) : l'URL est la seule source. Ouverture : l'onglet de l'URL, sinon la synthèse ; un onglet que l'objet n'a pas (`valides`)
 * ouvre la synthèse. Choisir un onglet change l'URL (retour arrière, rechargement et lien direct rouvrent le même onglet) ; la synthèse est l'onglet sans paramètre.
 * Un ancien lien (`?onglet=notation`, `?onglet=evaluations`) est redirigé sur place vers l'onglet qui le remplace.
 */
export const useOngletUrl = (_id: Ref<string>, valides?: Ref<readonly string[]>): WritableComputedRef<string> => {
  const route = useRoute()
  watch(() => route.query['onglet'], (q) => {
    const nouveau = ongletAncien(q)
    if (nouveau !== null) void navigateTo({ query: { ...route.query, onglet: nouveau } }, { replace: true })
  }, { immediate: true })
  return computed<string>({
    get: () => {
      const o = ongletDeUrl(route.query['onglet'])
      return valides === undefined || valides.value.includes(o) ? o : 'synthese'
    },
    set: (o) => { void navigateTo({ query: { ...route.query, onglet: o === 'synthese' ? undefined : o } }) },
  })
}
