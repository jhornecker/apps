import { useApiBudget } from '~/api/budget'
import { ref } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { useApiAdherences } from '~/api/adherences'
import { useEnvoi } from '~/composables/useEnvoi'
import type { DependancesInitiativeApi } from '~/api/adherences.types'
import type { LotsInitiativeApi } from '~/api/roadmap.types'

/** Données de l'onglet Planning : lots et dépendances lus par le BFF, et l'exécution d'une commande suivie de la relecture. */
export const usePlanningDonnees = (id: () => string, surChange: () => void) => {
  /** Transport brut : reste pour `modifierObjet` (objets), migré avec son domaine. */
  const api = useApi()
  const budget = useApiBudget()
  const adherences = useApiAdherences()
  const roadmap = useApiRoadmap()
  const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
  const lots = ref<LotsInitiativeApi | undefined>(undefined)
  const deps = ref<DependancesInitiativeApi | undefined>(undefined)
  const { erreur, dire } = useEnvoi()
  const occupe = ref(false)

  const charger = async (): Promise<void> => {
    try {
      const [l, d] = await Promise.all([
        roadmap.lireLotsInitiative({ id: id() }),
        adherences.lireDependancesInitiative({ id: id() }),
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
  return { api, budget, adherences, roadmap, etat, lots, deps, erreur, occupe, charger, executer }
}
export type PlanningDonnees = ReturnType<typeof usePlanningDonnees>
