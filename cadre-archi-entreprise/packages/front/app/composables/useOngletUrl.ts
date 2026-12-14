import { computed, watch, type Ref, type WritableComputedRef } from 'vue'
import { ongletAncien, ongletAncienInitiative, ongletDeUrl } from '~/utils/fiches/onglets'

/**
 * Onglet courant de la fiche, lié à `?onglet=` (UX-E19) : l'URL est la seule source. Ouverture : l'onglet de l'URL, sinon la synthèse ; un onglet que l'objet n'a pas (`valides`)
 * ouvre la synthèse. Choisir un onglet change l'URL (retour arrière, rechargement et lien direct rouvrent le même onglet) ; la synthèse est l'onglet sans paramètre.
 * Un ancien lien (`?onglet=notation`, `?onglet=evaluations`) est redirigé sur place vers l'onglet qui le remplace.
 */
export const useOngletUrl = (_id: Ref<string>, valides?: Ref<readonly string[]>, initiative?: Ref<boolean>): WritableComputedRef<string> => {
  const route = useRoute()
  watch(() => route.query['onglet'], (q) => {
    const nouveau = ongletAncien(q) ?? (initiative?.value === true ? ongletAncienInitiative(q) : null)
    if (nouveau !== null) void navigateTo({ query: { ...route.query, onglet: nouveau } }, { replace: true })
  }, { immediate: true })
  return computed<string>({
    get: () => {
      const q = route.query['onglet']
      const o = initiative?.value === true && ongletAncienInitiative(q) !== null ? (ongletAncienInitiative(q) as string) : ongletDeUrl(q)
      // L'historique est un lien de la synthèse : l'onglet n'est pas listé mais son URL s'ouvre. Les documents sont avec les échanges.
      if (o === 'historique') return o
      if (o === 'documents' && initiative?.value !== true) return 'commentaires'
      return valides === undefined || valides.value.includes(o) ? o : 'synthese'
    },
    set: (o) => { void navigateTo({ query: { ...route.query, onglet: o === 'synthese' ? undefined : o } }) },
  })
}
