import { ref, type Ref } from 'vue'
import type { EcartEquipesApi, LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Écart « capacité fixée − coût des équipes » par portefeuille pour un trimestre : lu au serveur, qui calcule tout. Une lecture qui échoue
 * (ou une route absente) ne casse jamais l'écran : le signal est un complément en lecture seule, il disparaît simplement.
 */
export const useEcartEquipes = (): { lignes: Ref<ReadonlyMap<string, LigneEcartEquipesApi>>; horsTrimestre: Ref<readonly string[]>; charger: (trimestre: string) => Promise<void> } => {
  const api = useApi()
  const lignes = ref<ReadonlyMap<string, LigneEcartEquipesApi>>(new Map())
  const horsTrimestre = ref<readonly string[]>([])
  const charger = async (trimestre: string): Promise<void> => {
    try {
      const r = await api.lire<EcartEquipesApi>(`equipes/ecart?trimestre=${encodeURIComponent(trimestre)}`)
      lignes.value = new Map(r.portefeuilles.map((p) => [p.portefeuille, p]))
      horsTrimestre.value = r.horsTrimestre
    } catch {
      lignes.value = new Map()
      horsTrimestre.value = []
    }
  }
  return { lignes, horsTrimestre, charger }
}
