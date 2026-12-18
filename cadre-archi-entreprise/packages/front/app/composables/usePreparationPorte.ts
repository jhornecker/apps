import { computed } from 'vue'

/**
 * Ouverture du parcours « Préparer la porte » (UX-E40) : l'URL est la seule source (`?preparer=a|b|prochaine&etape=<attendu>`), comme l'onglet de la fiche.
 * Un bouton n'a donc qu'un lien à poser ; retour arrière, rechargement et lien direct rouvrent le même parcours à la même étape.
 */
export const usePreparationPorte = () => {
  const route = useRoute()
  const q = computed(() => (typeof route.query['preparer'] === 'string' ? route.query['preparer'] : null))
  const ouverte = computed(() => q.value !== null)
  const porte = computed<'a' | 'b' | null>(() => (q.value === 'a' || q.value === 'b' ? q.value : null))
  const etape = computed(() => (typeof route.query['etape'] === 'string' ? route.query['etape'] : null))
  const lien = (p: 'a' | 'b' | 'prochaine' = 'prochaine', e?: string) => ({ query: { ...route.query, preparer: p, etape: e } })
  const ouvrir = (p: 'a' | 'b' | 'prochaine' = 'prochaine', e?: string): void => { void navigateTo(lien(p, e)) }
  const fermer = (): void => { if (ouverte.value) void navigateTo({ query: { ...route.query, preparer: undefined, etape: undefined } }, { replace: true }) }
  return { ouverte, porte, etape, lien, ouvrir, fermer }
}
