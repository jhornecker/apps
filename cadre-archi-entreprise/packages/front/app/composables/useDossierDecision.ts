import { ref, type Ref } from 'vue'
import { useApiInstances } from '~/api/instances'
import type { GesteDecisionApi } from '~/api/instances.types'

/**
 * Avancement du dossier d'une décision : UNE source pour la porte, le dossier et la séance (le dossier servi par `lireGesteDecision`, pièces présentes sur attendues).
 * Quand la lecture échoue, l'avancement reste inconnu (`null`) : rien n'est inventé.
 */
export type AvancementDossier = { pourcent: number; complet: boolean; presents: number; attendus: number }
export const pourcentDossier = (presents: number, attendus: number): number => (attendus === 0 ? 0 : Math.round((presents / attendus) * 100))
/** `geste` : la lecture entière (geste `proposer`, séances possibles, document), pour que l'écran n'en refasse pas une seconde. */
export const useDossierDecision = (): { avancement: Ref<AvancementDossier | null>; geste: Ref<GesteDecisionApi | null>; charger: (id: string) => Promise<void> } => {
  const api = useApiInstances()
  const avancement = ref<AvancementDossier | null>(null)
  const geste = ref<GesteDecisionApi | null>(null)
  const charger = async (id: string): Promise<void> => {
    try {
      const lu = await api.lireGesteDecision({ id })
      const d = lu.dossier
      geste.value = lu
      avancement.value = { pourcent: pourcentDossier(d.presents, d.attendus), complet: d.complet, presents: d.presents, attendus: d.attendus }
    } catch {
      avancement.value = null
      geste.value = null
    }
  }
  return { avancement, geste, charger }
}
