import { onMounted, ref, watch } from 'vue'
import { useApiRevues } from '~/api/revues'
import type { DecisionRevueApi } from '~/api/revues.types'

/**
 * Lecture de la décision d'une revue d'engagement (`GET /decisions/committee/:decision/review`, UX-E21-R6), partagée par les tuiles du haut de fiche, la synthèse et le
 * bouton « Rendre la décision » : le serveur calcule tout (options et leur volet, préremplissage, choix, gestes), le front l'affiche. Une décision de porte qui ne franchit aucune
 * revue (refus `decision_sans_revue`) rend `vue` nul : l'écran garde alors la fiche générique.
 */
export const useDecisionRevue = (decision: () => string | null, empreinte: () => string | null | undefined = () => null) => {
  const api = useApiRevues()
  const vue = ref<DecisionRevueApi | null>(null)
  const charge = ref(false)
  const charger = async (): Promise<void> => {
    const id = decision()
    if (id === null) { vue.value = null; return }
    try {
      vue.value = await api.lireDecisionRevue({ decision: id })
    } catch {
      vue.value = null
    } finally {
      charge.value = true
    }
  }
  onMounted(() => { void charger() })
  watch(() => [decision(), empreinte()], () => { void charger() })
  return { vue, charge, charger }
}
