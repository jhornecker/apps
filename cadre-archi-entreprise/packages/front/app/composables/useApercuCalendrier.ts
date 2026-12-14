import { onBeforeUnmount, ref, watch } from 'vue'
import { useApiObjets } from '~/api/objets'
import type { SaisieCalendrierApi, SortieCalendrierApi } from '~/api/objets.types'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Aperçu du calendrier d'une initiative (UX-E20, LLD fiche-initiative-serveur § 2.6) : à chaque saisie, le serveur calcule la fin ou le début
 * (`GET /initiatives/:id/calendrier/apercu`) sans rien écrire ; le front n'additionne rien. Le dernier appel gagne (une réponse périmée est jetée).
 * `saisie` rend `null` tant que la saisie est incomplète ou inchangée : aucun appel. Un refus du serveur (`calendrier_incomplet`, `duree_hors_bornes`)
 * est rendu tel quel, traduit, dans `refus`.
 */
export const useApercuCalendrier = (id: () => string, saisie: () => SaisieCalendrierApi | null, delaiMs = 250) => {
  const api = useApiObjets()
  const { traduire } = useEnvoi()
  const apercu = ref<SortieCalendrierApi | null>(null)
  const refus = ref('')
  const chargement = ref(false)
  let appel = 0
  let minuteur: ReturnType<typeof setTimeout> | undefined

  const lancer = async (s: SaisieCalendrierApi | null): Promise<SortieCalendrierApi | null> => {
    const numero = ++appel
    refus.value = ''
    if (s === null) {
      apercu.value = null
      chargement.value = false
      return null
    }
    chargement.value = true
    try {
      const sortie = await api.apercuCalendrier({ id: id(), saisie: s })
      if (numero !== appel) return null
      apercu.value = sortie
      return sortie
    } catch (e) {
      if (numero !== appel) return null
      apercu.value = null
      refus.value = traduire(e)
      return null
    } finally {
      if (numero === appel) chargement.value = false
    }
  }

  watch(() => JSON.stringify(saisie()), () => {
    clearTimeout(minuteur)
    const s = saisie()
    if (s === null) { void lancer(null); return }
    chargement.value = true
    minuteur = setTimeout(() => { void lancer(s) }, delaiMs)
  }, { immediate: true })
  onBeforeUnmount(() => { clearTimeout(minuteur); appel++ })

  /** Calcul immédiat, sans attendre la saisie : rend le calendrier calculé, ou `null` si le serveur refuse (`refus` dit pourquoi). */
  const calculer = (s: SaisieCalendrierApi): Promise<SortieCalendrierApi | null> => { clearTimeout(minuteur); return lancer(s) }
  return { apercu, refus, chargement, calculer }
}
