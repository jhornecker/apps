import { ref, type Ref } from 'vue'
import { useApiInstances } from '~/api/instances'

/**
 * Avancement du dossier d'une décision : UNE source pour la porte, le dossier et la séance (le dossier servi par `lireGesteDecision`, pièces présentes sur attendues).
 * Quand la lecture échoue, l'avancement reste inconnu (`null`) : rien n'est inventé.
 */
export type AvancementDossier = { pourcent: number; complet: boolean; presents: number; attendus: number }
export const pourcentDossier = (presents: number, attendus: number): number => (attendus === 0 ? 0 : Math.round((presents / attendus) * 100))
export const useDossierDecision = (): { avancement: Ref<AvancementDossier | null>; charger: (id: string) => Promise<void> } => {
  const api = useApiInstances()
  const avancement = ref<AvancementDossier | null>(null)
  const charger = async (id: string): Promise<void> => {
    try {
      const d = (await api.lireGesteDecision({ id })).dossier
      avancement.value = { pourcent: pourcentDossier(d.presents, d.attendus), complet: d.complet, presents: d.presents, attendus: d.attendus }
    } catch {
      avancement.value = null
    }
  }
  return { avancement, charger }
}
