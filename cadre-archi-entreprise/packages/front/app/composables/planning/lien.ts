import { ref } from 'vue'
import type { DependanceApi } from '~/utils/dependances'
import type { PlanningDonnees } from './donnees'
import type { PlanningEdition } from './edition'

/** Mode « lier un projet » : choisir la source (un lot) puis la cible dans le graphique, ou ouvrir le détail d'un lot. */
export const usePlanningLien = (id: () => string, { deps, api, executer, charger }: PlanningDonnees, ed: PlanningEdition) => {
  /** Lot depuis lequel on choisit une cible dans le graphique (mode « lier »). */
  const modeLien = ref<string | undefined>(undefined)
  const lienDepuis = ref<string | undefined>(undefined)
  const cibleLien = ref<string | undefined>(undefined)
  const modifierLot = ref<string | undefined>(undefined)

  const demarrerLien = (lot: string): void => {
    modeLien.value = lot
    cibleLien.value = undefined
    lienDepuis.value = undefined
  }
  const annulerLien = (): void => {
    modeLien.value = undefined
    cibleLien.value = undefined
    lienDepuis.value = undefined
  }
  const choisirCible = (cle: string): void => {
    if (modeLien.value === undefined) return
    cibleLien.value = cle
    lienDepuis.value = modeLien.value
    modeLien.value = undefined
  }
  const rechercherCible = (): void => {
    lienDepuis.value = modeLien.value ?? ed.choisi.value ?? deps.value?.noeuds[0]?.noeud ?? id()
    cibleLien.value = undefined
    modeLien.value = undefined
  }
  const retirer = async (d: DependanceApi): Promise<void> => {
    await executer(() => api.ecrire('commandes/retirerDependance', 'POST', { source: d.source, cible: d.cible }))
  }
  const apresFormulaire = async (): Promise<void> => {
    annulerLien()
    modifierLot.value = undefined
    await charger()
  }
  return { modeLien, lienDepuis, cibleLien, modifierLot, demarrerLien, annulerLien, choisirCible, rechercherCible, retirer, apresFormulaire }
}
