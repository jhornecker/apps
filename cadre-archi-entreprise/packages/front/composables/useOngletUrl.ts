import { ref, watch, type Ref } from 'vue'
import { ongletDeUrl } from '~/utils/fiches/onglets'

/**
 * Onglet courant de la fiche, lié à `?onglet=` (sorti de `pages/fiches/[id].vue`, audit UX-E08-L2 m6). Ouverture : l'onglet de l'URL, sinon la synthèse ;
 * changement d'objet : on relit l'URL. Lien vers un onglet de la même fiche (« Compléter » de la porte B, « Noter » de la synthèse, UX-E08) : l'URL change,
 * pas l'objet, l'onglet suit. Un autre onglet choisi à la main retire `?onglet=` de l'URL, pour que le même lien rouvre l'onglet.
 */
export const useOngletUrl = (id: Ref<string>): Ref<string> => {
  const route = useRoute()
  const depuisUrl = (): string => ongletDeUrl(route.query['onglet'])
  const onglet = ref(depuisUrl())
  watch(id, () => { onglet.value = depuisUrl() })
  watch(() => route.query['onglet'], (q) => { if (q !== undefined) onglet.value = depuisUrl() })
  watch(onglet, (o) => { if (route.query['onglet'] !== undefined && route.query['onglet'] !== o) void navigateTo({ query: { ...route.query, onglet: undefined } }, { replace: true }) })
  return onglet
}
