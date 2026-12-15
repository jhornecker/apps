import { ref } from 'vue'
import { useApiTjm } from '~/api/tjm'
import type { LectureTjmApi } from '~/utils/tjm'

/**
 * Lecture des TJM du Paramétrage (`GET /daily-rates`) : les trois niveaux, les valeurs résolues par le serveur et le droit de saisie (`modifiable`).
 * Une lecture qui échoue laisse `lecture` à `null` : l'écran reste utilisable et n'affiche aucun champ de saisie des TJM (jamais d'écriture sans droit lu).
 */
export const useLectureTjm = () => {
  const api = useApiTjm()
  const lecture = ref<LectureTjmApi | null>(null)
  const erreur = ref(false)
  const charger = async (): Promise<void> => {
    try {
      lecture.value = await api.lireTjm()
      erreur.value = false
    } catch {
      lecture.value = null
      erreur.value = true
    }
  }
  return { api, lecture, erreur, charger }
}
