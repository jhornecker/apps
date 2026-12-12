import { ref } from 'vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { DependancesInitiativeApi } from '~/utils/dependances'
import type { LotsInitiativeApi } from '~/utils/lots'

/** Données de l'onglet Planning : lots et dépendances lus par le BFF, et l'exécution d'une commande suivie de la relecture. */
export const usePlanningDonnees = (id: () => string, surChange: () => void) => {
  const api = useApi()
  const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
  const lots = ref<LotsInitiativeApi | undefined>(undefined)
  const deps = ref<DependancesInitiativeApi | undefined>(undefined)
  const { erreur, dire } = useEnvoi()
  const occupe = ref(false)

  const charger = async (): Promise<void> => {
    try {
      const [l, d] = await Promise.all([
        api.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(id())}/lots`),
        api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(id())}/dependances`),
      ])
      lots.value = l
      deps.value = d
      etat.value = 'pret'
    } catch {
      etat.value = 'erreur'
    }
  }
  const executer = async (action: () => Promise<unknown>): Promise<boolean> => {
    if (occupe.value) return false
    occupe.value = true
    erreur.value = ''
    try {
      await action()
      await charger()
      surChange()
      return true
    } catch (e) {
      dire(e)
      return false
    } finally {
      occupe.value = false
    }
  }
  return { api, etat, lots, deps, erreur, occupe, charger, executer }
}
export type PlanningDonnees = ReturnType<typeof usePlanningDonnees>
